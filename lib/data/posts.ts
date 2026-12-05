import "server-only";
import { z } from "zod";
import { fail, iso, isoOrNull, isPro, ok } from "@/lib/data/access";
import { listConnections } from "@/lib/data/connections";
import { checkPost } from "@/lib/data/post-rules";
import type { MediaItem, Post, PostDraft, PostTarget, Result } from "@/lib/data/types";
import { db } from "@/lib/db";
import { isPublicHttpsAppUrl } from "@/lib/env";
import type { Prisma } from "@/lib/generated/prisma/client";
import { enqueueJob } from "@/lib/jobs";
import { toMediaItem } from "@/lib/media";
import { PUBLISH_JOB_TYPE, PUBLISH_MAX_ATTEMPTS } from "@/lib/publishing";
import { MAX_CAPTION_LENGTH, MAX_MEDIA, PROVIDER_LABELS, PUBLIC_MEDIA_URL_MESSAGE } from "@/lib/publishing-rules";

/**
 * Posts (New post + post heads in Comments) on Postgres.
 *
 * - The New post draft is the user's newest `Post` with status DRAFT (caption, `draftDestinations`,
 *   ordered PostMedia). Files arrive through `POST /api/media`; the draft references them by id.
 * - Publish turns that draft into a SUBMITTED post with one PostTarget per destination and queues one
 *   `post.publishTarget` job per target (lib/publishing.ts runs them in the worker).
 * - `source INSTAGRAM` posts (made outside Linkee, pulled in by syncs and comments) show in the list with their Instagram cover.
 *
 * Target statuses: FAILED = Meta said no (retry). UNCONFIRMED = the request may have gone through but
 * we couldn't confirm it (see lib/publishing.ts); the creator checks their profile and answers with
 * "It's there" (markPublished) or "Publish again" (publishAgain).
 */

const PRO_ONLY = "New post is part of Pro.";

const postInclude = {
  media: { orderBy: { position: "asc" }, include: { media: true } },
  targets: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.PostInclude;
type PostRow = Prisma.PostGetPayload<{ include: typeof postInclude }>;

function toTarget(t: PostRow["targets"][number]): PostTarget {
  return {
    connectionId: t.socialAccountId ?? "",
    provider: t.provider === "FACEBOOK" ? "FACEBOOK" : "INSTAGRAM",
    accountName: t.accountName,
    status: t.status,
    error: t.error,
    publishedAt: isoOrNull(t.publishedAt),
  };
}

function toPost(p: PostRow): Post {
  const media: MediaItem[] =
    p.source === "INSTAGRAM"
      ? [{ id: p.id, kind: "IMAGE", url: p.remoteThumbnailUrl ?? "", name: "", width: 1080, height: 1080, sizeBytes: 0 }]
      : p.media.map((pm) => toMediaItem(pm.media));
  return { id: p.id, userId: p.userId, caption: p.caption, media, targets: p.targets.map(toTarget), createdAt: iso(p.createdAt) };
}

export async function listPosts(userId: string): Promise<Post[]> {
  const rows = await db.post.findMany({ where: { userId, status: "SUBMITTED" }, orderBy: { createdAt: "desc" }, include: postInclude });
  return rows.map(toPost);
}

export async function getPost(userId: string, postId: string): Promise<Post | null> {
  const row = await db.post.findFirst({ where: { id: postId, userId, status: "SUBMITTED" }, include: postInclude });
  return row ? toPost(row) : null;
}

// ───────────────────────────── New post draft (autosave) ─────────────────────────────

const findDraft = (userId: string) =>
  db.post.findFirst({ where: { userId, status: "DRAFT", source: "LINKEE" }, orderBy: { createdAt: "desc" }, include: postInclude });

/** The saved draft, or an empty one with every working connection preselected. */
export async function getPostDraft(userId: string): Promise<PostDraft> {
  const draft = await findDraft(userId);
  if (draft) {
    return { destinations: draft.draftDestinations, caption: draft.caption, media: draft.media.map((pm) => toMediaItem(pm.media)), savedAt: iso(draft.updatedAt) };
  }
  const accounts = await db.socialAccount.findMany({ where: { userId, status: "ACTIVE" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  return { destinations: accounts.map((a) => a.id), caption: "", media: [], savedAt: null };
}

const draftSchema = z.object({
  destinations: z.array(z.string().min(1).max(64)).max(20),
  caption: z.string().max(MAX_CAPTION_LENGTH, `Captions can be up to ${MAX_CAPTION_LENGTH} characters.`),
  /** Ids of uploaded media (POST /api/media), in display order. */
  mediaIds: z.array(z.string().min(1).max(80)).max(MAX_MEDIA, `Up to ${MAX_MEDIA} photos or videos per post.`),
});
export type PostDraftInput = z.infer<typeof draftSchema>;

const MISSING_MEDIA = "Some media is no longer available. Remove it and upload it again.";

/** Upserts the draft post: caption, destinations and media order. Media must be the user's own uploads. */
async function writeDraft(tx: Prisma.TransactionClient, userId: string, input: PostDraftInput): Promise<{ id: string; updatedAt: Date }> {
  const mediaIds = [...new Set(input.mediaIds)];
  if (mediaIds.length) {
    const owned = await tx.mediaAsset.count({ where: { id: { in: mediaIds }, userId } });
    if (owned !== mediaIds.length) throw new DraftError(MISSING_MEDIA);
  }
  const data = { caption: input.caption, draftDestinations: [...new Set(input.destinations)] };
  const existing = await tx.post.findFirst({ where: { userId, status: "DRAFT", source: "LINKEE" }, orderBy: { createdAt: "desc" }, select: { id: true } });
  const post = existing
    ? await tx.post.update({ where: { id: existing.id }, data, select: { id: true, updatedAt: true } })
    : await tx.post.create({ data: { userId, ...data }, select: { id: true, updatedAt: true } });
  await tx.postMedia.deleteMany({ where: { postId: post.id } });
  if (mediaIds.length) {
    await tx.postMedia.createMany({ data: mediaIds.map((mediaAssetId, position) => ({ postId: post.id, mediaAssetId, position })) });
  }
  return post;
}

class DraftError extends Error {}

export async function savePostDraft(userId: string, input: PostDraftInput): Promise<Result<{ savedAt: string }>> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    const post = await db.$transaction((tx) => writeDraft(tx, userId, parsed.data));
    return ok({ savedAt: iso(post.updatedAt) });
  } catch (err) {
    if (err instanceof DraftError) return fail(err.message);
    throw err;
  }
}

// ───────────────────────────── Publishing ─────────────────────────────

/** Saves the draft, checks it against the real connections, submits it and queues publishing. */
export async function publishPost(userId: string, input: PostDraftInput): Promise<Result<{ postId: string }>> {
  if (!(await isPro(userId))) return fail(PRO_ONLY);
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const draftInput = parsed.data;

  const mediaIds = [...new Set(draftInput.mediaIds)];
  const assets = mediaIds.length ? await db.mediaAsset.findMany({ where: { id: { in: mediaIds }, userId } }) : [];
  if (assets.length !== mediaIds.length) return fail(MISSING_MEDIA);
  const byId = new Map(assets.map((a) => [a.id, toMediaItem(a)]));
  const media = mediaIds.map((id) => byId.get(id)!);

  const connections = await listConnections(userId);
  const { selected, checks, ok: publishable } = checkPost(connections, { destinations: draftInput.destinations, caption: draftInput.caption, media });
  if (!publishable) return fail(checks.find((c) => c.level === "error")?.text ?? "This post can't be published yet.");
  if (media.length && !isPublicHttpsAppUrl()) return fail(PUBLIC_MEDIA_URL_MESSAGE);

  const accounts = await db.socialAccount.findMany({
    where: { id: { in: selected.map((c) => c.id) }, userId, status: "ACTIVE" },
    select: { id: true, provider: true, username: true, displayName: true },
  });
  if (accounts.length !== selected.length) return fail("One of the selected accounts needs to be reconnected. Refresh the page and try again.");

  try {
    const postId = await db.$transaction(async (tx) => {
      const draft = await writeDraft(tx, userId, draftInput);
      // Status guard: a second Publish (double click, second tab) can't submit the same draft twice.
      const { count } = await tx.post.updateMany({ where: { id: draft.id, status: "DRAFT" }, data: { status: "SUBMITTED", submittedAt: new Date(), draftDestinations: [] } });
      if (count === 0) throw new DraftError("This post was already published. Start a new post.");
      for (const account of accounts) {
        const accountName = account.provider === "INSTAGRAM" ? (account.username ?? account.displayName) : account.displayName;
        const target = await tx.postTarget.create({
          data: { postId: draft.id, socialAccountId: account.id, provider: account.provider, accountName },
          select: { id: true },
        });
        await enqueueJob(PUBLISH_JOB_TYPE, { targetId: target.id }, { dedupeKey: `publish:${target.id}:0`, maxAttempts: PUBLISH_MAX_ATTEMPTS }, tx);
      }
      // The next New post starts empty with the same destinations.
      await tx.post.create({ data: { userId, draftDestinations: draftInput.destinations } });
      return draft.id;
    });
    return ok({ postId });
  } catch (err) {
    if (err instanceof DraftError) return fail(err.message);
    throw err;
  }
}

const targetSelect = {
  id: true,
  status: true,
  attempts: true,
  provider: true,
  accountName: true,
  remoteUrl: true,
  socialAccount: { select: { status: true, username: true } },
} satisfies Prisma.PostTargetSelect;
type OwnTarget = Prisma.PostTargetGetPayload<{ select: typeof targetSelect }>;

const ownTarget = (userId: string, postId: string, connectionId: string): Promise<OwnTarget | null> =>
  db.postTarget.findFirst({ where: { postId, socialAccountId: connectionId, post: { userId, status: "SUBMITTED" } }, select: targetSelect });

/** Puts a FAILED / UNCONFIRMED target back in the queue with a fresh dedupe key. */
async function requeue(target: { id: string; attempts: number }, from: "FAILED" | "UNCONFIRMED"): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.postTarget.updateMany({ where: { id: target.id, status: from }, data: { status: "PENDING", error: null } });
    if (count === 0) return false;
    await enqueueJob(PUBLISH_JOB_TYPE, { targetId: target.id }, { dedupeKey: `publish:${target.id}:${target.attempts}:${Date.now()}`, maxAttempts: PUBLISH_MAX_ATTEMPTS }, tx);
    return true;
  });
}

function blocked(target: OwnTarget): string | null {
  if (!target.socialAccount) return `${target.accountName} was disconnected from Linkee. Connect it again and create a new post.`;
  if (target.socialAccount.status !== "ACTIVE") return `Reconnect ${target.accountName}, then try again.`;
  return null;
}

/** Retry a failed network. */
export async function retryTarget(userId: string, postId: string, connectionId: string): Promise<Result<{ network: string }>> {
  if (!(await isPro(userId))) return fail(PRO_ONLY);
  const target = await ownTarget(userId, postId, connectionId);
  if (!target || target.status !== "FAILED") return fail("Nothing to retry.");
  const why = blocked(target);
  if (why) return fail(why);
  if (!(await requeue(target, "FAILED"))) return fail("This destination is already being retried.");
  return ok({ network: PROVIDER_LABELS[target.provider === "FACEBOOK" ? "FACEBOOK" : "INSTAGRAM"] });
}

/** "It's there": the creator saw the unconfirmed post on their profile. */
export async function markPublished(userId: string, postId: string, connectionId: string): Promise<Result> {
  const target = await ownTarget(userId, postId, connectionId);
  if (!target || target.status !== "UNCONFIRMED") return fail("Nothing to confirm.");
  const username = target.socialAccount?.username;
  const remoteUrl = target.remoteUrl ?? (target.provider === "INSTAGRAM" && username ? `https://www.instagram.com/${username}/` : null);
  const { count } = await db.postTarget.updateMany({
    where: { id: target.id, status: "UNCONFIRMED" },
    data: { status: "PUBLISHED", error: null, publishedAt: new Date(), remoteUrl },
  });
  return count ? ok(null) : fail("Nothing to confirm.");
}

/**
 * "Publish again" for an unconfirmed post (the creator checked it isn't on the profile). Instagram
 * reuses its media container, so if the post did go out the worker sees that and records it instead
 * of posting twice; Facebook has no such check, which is why the creator confirms first.
 */
export async function publishAgain(userId: string, postId: string, connectionId: string): Promise<Result> {
  if (!(await isPro(userId))) return fail(PRO_ONLY);
  const target = await ownTarget(userId, postId, connectionId);
  if (!target || target.status !== "UNCONFIRMED") return fail("Nothing to publish again.");
  const why = blocked(target);
  if (why) return fail(why);
  if (!(await requeue(target, "UNCONFIRMED"))) return fail("Nothing to publish again.");
  return ok(null);
}
