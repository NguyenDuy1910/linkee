import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { db } from "@/lib/db";
import { isPublicHttpsAppUrl } from "@/lib/env";
import type { Job, PostTarget, SocialAccount } from "@/lib/generated/prisma/client";
import { PermanentJobError, type JobHandler, type JobResult } from "@/lib/jobs";
import { publicMediaUrl } from "@/lib/media";
import { PUBLIC_MEDIA_URL_MESSAGE } from "@/lib/publishing-rules";
import { publishToPage, type PublishMedia } from "@/lib/social/facebook";
import {
  createInstagramContainers,
  getContainerStatus,
  getPermalink,
  getPublishingQuota,
  publishContainer,
} from "@/lib/social/instagram-publish";
import { describeMetaError, MetaApiError } from "@/lib/social/meta";
import { getAccessToken, noteProviderError } from "@/lib/social/tokens";

/**
 * Publish worker. lib/data/posts.ts submits a post (one PostTarget + one job per destination);
 * each target then publishes, fails and retries independently here. Media goes to Meta as absolute
 * public URLs (`publicMediaUrl`), which is why publishing needs a public HTTPS APP_URL.
 *
 * Outcomes:
 * - PUBLISHED: Meta confirmed (remoteUrl = permalink, or the profile URL if unknown).
 * - FAILED: Meta rejected it or it can't run (error = user-facing message via `describeMetaError`).
 *   Safe to Retry.
 * - UNCONFIRMED: the publish request may have gone through but we never saw the answer:
 *   - Facebook: network drop / timeout / 5xx / code 1-2 on the publish call, or a run that stopped
 *     mid-request (target found PUBLISHING). Facebook has no container to check, so we never repeat it.
 *   - Instagram: the container was FINISHED and `media_publish` kept failing transiently until the
 *     job ran out of attempts. (Earlier attempts are safe to repeat: each re-reads the container
 *     status first and records PUBLISHED if the previous call actually went through.)
 *   The creator checks their profile and picks "It's there" or "Publish again" (lib/data/posts.ts).
 */

export const PUBLISH_JOB_TYPE = "post.publishTarget";
export const PUBLISH_MAX_ATTEMPTS = 4;
/** Instagram video processing: poll every 10s, give up 20 minutes after the job was queued. */
const IG_POLL_MS = 10_000;
const IG_PROCESSING_LIMIT_MS = 20 * 60_000;

const UNCONFIRMED_FACEBOOK = "We couldn't confirm whether this post reached Facebook. Check your Page.";
const UNCONFIRMED_INSTAGRAM = "We couldn't confirm whether this post reached Instagram. Check your profile.";

async function unconfirmTarget(targetId: string, error: string): Promise<void> {
  await db.postTarget.update({ where: { id: targetId }, data: { status: "UNCONFIRMED", error: error.slice(0, 1000) } });
}
// ───────────────────────────── Worker ─────────────────────────────

const payloadSchema = z.object({ targetId: z.string().min(1) });

async function failTarget(targetId: string, error: string): Promise<void> {
  await db.postTarget.update({ where: { id: targetId }, data: { status: "FAILED", error: error.slice(0, 1000) } });
}

async function markPublished(targetId: string, remotePostId: string | null, remoteUrl: string | null): Promise<void> {
  await db.postTarget.update({
    where: { id: targetId },
    data: { status: "PUBLISHED", remotePostId, remoteUrl, publishedAt: new Date(), error: null },
  });
}

/**
 * Job "post.publishTarget" ({ targetId }). Idempotent: PUBLISHED targets are skipped,
 * Instagram containers are reused, and a Facebook request interrupted mid-flight is never
 * blindly repeated.
 */
export const handlePublishTarget: JobHandler = async (payload, job) => {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid post.publishTarget payload");

  const target = await db.postTarget.findUnique({
    where: { id: parsed.data.targetId },
    include: {
      socialAccount: true,
      post: { include: { media: { orderBy: { position: "asc" }, include: { media: true } } } },
    },
  });
  // Post deleted, already done, or waiting for the creator (Retry / It's there / Publish again).
  if (!target || target.status === "PUBLISHED" || target.status === "FAILED" || target.status === "UNCONFIRMED") return;

  if (target.status === "PENDING") {
    const { count } = await db.postTarget.updateMany({
      where: { id: target.id, status: "PENDING" },
      data: { status: "PUBLISHING", attempts: { increment: 1 } },
    });
    if (count === 0) return;
  } else if (target.provider === "FACEBOOK") {
    // PUBLISHING on entry means a previous run stopped mid-request; the post may exist.
    await unconfirmTarget(target.id, UNCONFIRMED_FACEBOOK);
    return;
  }
  // Instagram targets already PUBLISHING continue: container polling or crash recovery.

  const account = target.socialAccount;
  if (!account) {
    await failTarget(target.id, `${target.accountName} was disconnected from Linkee.`);
    return;
  }
  if (account.status !== "ACTIVE") {
    await failTarget(target.id, `Reconnect ${target.accountName} in Settings, then retry.`);
    return;
  }
  const assets = target.post.media.map((pm) => pm.media);
  if (assets.length > 0 && !isPublicHttpsAppUrl()) {
    await failTarget(target.id, PUBLIC_MEDIA_URL_MESSAGE);
    return;
  }
  const media: PublishMedia[] = assets.map((m) => ({ kind: m.kind, url: publicMediaUrl(m.storageKey) }));
  const caption = target.post.caption;

  try {
    const token = await getAccessToken(account);
    if (target.provider === "FACEBOOK") {
      const res = await publishToPage({ pageId: account.providerAccountId, token, caption, media });
      await markPublished(target.id, res.remotePostId, res.remoteUrl);
      return;
    }
    return await publishInstagram(target, account, token, caption, media, job);
  } catch (err) {
    await handlePublishFailure(target, account, err, job);
  }
};

async function publishInstagram(
  target: PostTarget,
  account: SocialAccount,
  token: string,
  caption: string,
  media: PublishMedia[],
  job: Job,
): Promise<JobResult> {
  const igUserId = account.providerAccountId;
  const profileUrl = account.username ? `https://www.instagram.com/${account.username}/` : null;
  let containerId = target.remoteContainerId;
  let justCreated = false;

  if (!containerId) {
    const quota = await getPublishingQuota(igUserId, token);
    if (quota.used >= quota.total) {
      await failTarget(
        target.id,
        `This Instagram account reached its limit of ${quota.total} API-published posts in 24 hours. Retry later.`,
      );
      return;
    }
    containerId = await createInstagramContainers({ igUserId, token, caption, media });
    // Saved before polling/publishing so a retry reuses it instead of creating a second post.
    await db.postTarget.update({ where: { id: target.id }, data: { remoteContainerId: containerId } });
    justCreated = true;
  }

  let { statusCode, status } = await getContainerStatus(containerId, token);
  // Photos usually finish within seconds; avoid a 10s reschedule for them.
  for (let i = 0; justCreated && statusCode === "IN_PROGRESS" && i < 3; i++) {
    await sleep(2_000);
    ({ statusCode, status } = await getContainerStatus(containerId, token));
  }

  switch (statusCode) {
    case "PUBLISHED":
      // Published by an earlier run that stopped before recording it; the media id is unknown.
      await markPublished(target.id, null, profileUrl);
      return;
    case "ERROR":
    case "EXPIRED":
      await db.postTarget.update({
        where: { id: target.id },
        data: {
          status: "FAILED",
          remoteContainerId: null,
          error: `Instagram couldn't process this media${status ? `: ${status}` : "."} Retry to upload it again.`.slice(0, 1000),
        },
      });
      return;
    case "IN_PROGRESS":
      if (Date.now() - job.createdAt.getTime() > IG_PROCESSING_LIMIT_MS) {
        // Container kept: a manual retry picks it up once Instagram finishes.
        await failTarget(target.id, "Instagram is still processing this video. Try again later.");
        return;
      }
      return { rescheduleInMs: IG_POLL_MS };
    case "FINISHED":
      break;
  }

  let mediaId: string;
  try {
    mediaId = await publishContainer(igUserId, containerId, token);
  } catch (err) {
    // Last attempt and still no answer: the post may be live. Earlier attempts rethrow; the next
    // run re-reads the container status before publishing again.
    if (err instanceof MetaApiError && err.isTransient && !err.isRateLimited && job.attempts >= job.maxAttempts) {
      await unconfirmTarget(target.id, UNCONFIRMED_INSTAGRAM);
      return;
    }
    throw err;
  }
  let permalink: string | null = null;
  try {
    permalink = await getPermalink(mediaId, token);
  } catch (err) {
    console.warn(`[publishing] permalink lookup failed for ${mediaId}: ${describeMetaError(err)}`);
  }
  await markPublished(target.id, mediaId, permalink ?? profileUrl);
}

async function handlePublishFailure(target: PostTarget, account: SocialAccount, err: unknown, job: Job): Promise<void> {
  if (await noteProviderError(account.id, err)) {
    const reason = err instanceof Error ? err.message : String(err);
    await failTarget(target.id, `Reconnect ${target.accountName} in Settings, then retry. (${reason})`);
    return;
  }
  if (!(err instanceof MetaApiError)) {
    console.error(`[publishing] target ${target.id} failed:`, err);
    await failTarget(target.id, "Something went wrong while publishing. Please retry.");
    return;
  }
  if (target.provider === "FACEBOOK" && err.isTransient && !err.isRateLimited) {
    // Network drop, timeout, 5xx or code 1/2: Facebook may have created the post anyway and
    // keeps no container we could check, so never repeat it automatically.
    await unconfirmTarget(target.id, UNCONFIRMED_FACEBOOK);
    return;
  }
  if (err.isTransient && job.attempts < job.maxAttempts) {
    // Back to PENDING so the job's next attempt claims it again (Instagram reuses its container).
    await db.postTarget.update({
      where: { id: target.id },
      data: { status: "PENDING", error: `${describeMetaError(err)} Retrying automatically…`.slice(0, 1000) },
    });
    throw err;
  }
  await failTarget(target.id, describeMetaError(err));
}
