import "server-only";
import { db } from "@/lib/db";
import { DM_MAX, PRIVATE_REPLY_WINDOW_MS, REPLY_MAX, threadAnswer, type DmRoute } from "@/lib/data/comment-rules";
import type { ReplySource, SocialAccount } from "@/lib/generated/prisma/client";
import {
  listMediaComments,
  listRecentMedia,
  replyToComment,
  sendDirectMessage,
  sendPrivateReply,
  type InstagramApiComment,
  type InstagramMedia,
} from "@/lib/social/instagram";
import { describeMetaError, MetaApiError } from "@/lib/social/meta";
import { getAccessToken, noteProviderError, ReconnectRequiredError } from "@/lib/social/tokens";

/**
 * Instagram comment plumbing shared by Comments, Automations, Auto-reply and the webhook:
 * pulling recent comments, and duplicate-safe public replies and DMs (Private Replies) that record
 * what was sent on the conversation.
 */

/** Posts pulled into Linkee per sync (newest first, with or without comments); older posts arrive with their next comment. */
const SYNC_POST_LIMIT = 5;
const SYNC_COMMENTS_PER_MEDIA = 50;
/** Longer than the job worker's stale-lock recovery (10 min) so a crashed send is never repeated early. */
const SEND_LOCK_MS = 15 * 60_000;

/** True when a comment was written by the connected account itself (our own replies). */
export function isOwnComment(
  account: Pick<SocialAccount, "providerAccountId" | "username">,
  author: { igId: string | null; username: string | null },
): boolean {
  if (author.igId && author.igId === account.providerAccountId) return true;
  return Boolean(author.username && account.username && author.username.toLowerCase() === account.username.toLowerCase());
}

export interface MediaComments {
  media: InstagramMedia;
  comments: InstagramApiComment[];
}

/** The latest posts (newest first) and their comments (threads flattened). Throws Meta / reconnect errors. */
export async function fetchRecentPosts(account: SocialAccount): Promise<MediaComments[]> {
  const token = await getAccessToken(account);
  const media = await listRecentMedia(account.providerAccountId, token, SYNC_POST_LIMIT);
  return Promise.all(media.map(async (m) => ({ media: m, comments: await listMediaComments(m.id, token, SYNC_COMMENTS_PER_MEDIA) })));
}

/** What the thread rules need from a conversation (lib/data/comment-rules `threadAnswer`). */
interface DmConvo {
  personUsername: string;
  socialAccount: { username: string | null };
  /** The comment the creator clicked Reply on (null: the thread's default). */
  replyTargetId: string | null;
  comments: { id: string; igCommentId: string; authorUsername: string | null; text: string; commentedAt: Date }[];
  directMessages: { direction: "IN" | "OUT"; sentAt: Date; replyToCommentId: string | null }[];
}

export type SendResult =
  | { ok: true }
  | {
      ok: false;
      /** User-facing. */
      error: string;
      needsReconnect?: boolean;
      /** Safe to retry automatically: Instagram throttled the call, so nothing was sent. */
      transient?: boolean;
    };

/** Takes the per-comment send lock (one reply or DM in flight per comment). */
async function lockComment(commentId: string): Promise<boolean> {
  const now = new Date();
  const lock = await db.instagramComment.updateMany({
    where: { id: commentId, OR: [{ replyLockedAt: null }, { replyLockedAt: { lt: new Date(now.getTime() - SEND_LOCK_MS) } }] },
    data: { replyLockedAt: now },
  });
  return lock.count === 1;
}

const unlockComment = (commentId: string) => db.instagramComment.update({ where: { id: commentId }, data: { replyLockedAt: null } });

/** Meta failure → what the creator reads, and whether it may be retried automatically. */
async function sendFailure(accountId: string, err: unknown, what: "reply" | "DM"): Promise<Extract<SendResult, { ok: false }>> {
  const needsReconnect = await noteProviderError(accountId, err);
  console.warn(`[instagram] ${what} failed for account ${accountId}: ${err instanceof Error ? err.message : err}`);
  if (err instanceof ReconnectRequiredError) return { ok: false, error: "Reconnect Instagram to reply.", needsReconnect: true };
  // Network drop, timeout, 5xx or code 1/2 after the POST: it may already be on Instagram.
  if (err instanceof MetaApiError && err.isTransient && !err.isRateLimited) {
    return {
      ok: false,
      error:
        what === "DM"
          ? "Instagram didn't confirm the DM. Check your Instagram messages before trying again."
          : "Instagram didn't confirm the reply. Check the post before trying again.",
    };
  }
  const transient = err instanceof MetaApiError && err.isRateLimited && !needsReconnect;
  return { ok: false, error: `Instagram didn't accept this ${what}: ${describeMetaError(err)}`, needsReconnect, transient };
}

/**
 * Posts a public reply in a comment's thread (under its top-level comment: Instagram has one level
 * of replies) and records it on the conversation (status Replied). Duplicate-safe: a per-comment
 * lock stops parallel sends; with `once`, a comment that already has a reply is never answered
 * again (automations, Auto-reply, Post all).
 */
export async function sendReply(opts: {
  commentId: string;
  text: string;
  source: ReplySource;
  automationId?: string | null;
  once?: boolean;
}): Promise<SendResult> {
  const text = opts.text.trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (text.length > REPLY_MAX) return { ok: false, error: `Keep it under ${REPLY_MAX.toLocaleString("en-US")} characters.` };

  const comment = await db.instagramComment.findUnique({ where: { id: opts.commentId }, include: { socialAccount: true } });
  if (!comment) return { ok: false, error: "That comment is no longer here." };
  if (opts.once && comment.status === "REPLIED") return { ok: false, error: "This comment already has a reply." };
  const account = comment.socialAccount;
  if (account.status !== "ACTIVE") return { ok: false, error: "Reconnect Instagram to reply.", needsReconnect: true };
  if (!(await lockComment(comment.id))) return { ok: false, error: "A reply is already being sent." };
  if (opts.once) {
    const fresh = await db.instagramComment.findUnique({ where: { id: comment.id }, select: { status: true } });
    if (fresh?.status === "REPLIED") {
      await unlockComment(comment.id);
      return { ok: false, error: "This comment already has a reply." };
    }
  }

  let remoteId: string;
  try {
    const token = await getAccessToken(account);
    remoteId = (await replyToComment(comment.parentIgCommentId ?? comment.igCommentId, text, token)).id;
  } catch (err) {
    const failure = await sendFailure(account.id, err, "reply");
    await db.$transaction([
      db.commentReply.create({
        data: { commentId: comment.id, text, source: opts.source, automationId: opts.automationId ?? null, status: "FAILED", error: failure.error.slice(0, 1000) },
      }),
      unlockComment(comment.id),
    ]);
    return failure;
  }

  const sentAt = new Date();
  await db.$transaction([
    // A sync may have stored our reply already (it shows up as a thread reply by the account).
    db.commentReply.upsert({
      where: { remoteReplyId: remoteId },
      create: { commentId: comment.id, text, source: opts.source, automationId: opts.automationId ?? null, status: "SENT", remoteReplyId: remoteId, sentAt },
      update: { source: opts.source, automationId: opts.automationId ?? null, status: "SENT", sentAt },
    }),
    db.instagramComment.update({ where: { id: comment.id }, data: { status: "REPLIED", replyLockedAt: null } }),
    ...(comment.conversationId
      ? [
          // The reply answers the thread: earlier comments still waiting in it are answered too.
          db.instagramComment.updateMany({
            where: { conversationId: comment.conversationId, status: "NEW", commentedAt: { lte: comment.commentedAt } },
            data: { status: "REPLIED" },
          }),
          db.conversation.update({
            where: { id: comment.conversationId },
            data: { status: "REPLIED", unread: false, draft: null, draftFromAi: false, replyTargetId: null },
          }),
        ]
      : []),
  ]);
  return { ok: true };
}

/**
 * Sends a DM in a thread and records it (status Sent as DM): to the author of the comment the thread
 * answers — a Private Reply to their newest comment inside its 7 days, or (thread starter only) a
 * message inside the 24 hours after they wrote to the account. `text` is what Linkee shows;
 * `deliver` (default `text`) is what Instagram receives.
 */
export async function sendDm(opts: {
  conversationId: string;
  text: string;
  deliver?: string;
  source: ReplySource;
  automationId?: string | null;
  link?: { title: string; url: string } | null;
  /** Only a Private Reply to this comment (automations answer the comment that matched). */
  commentId?: string;
}): Promise<SendResult> {
  const text = opts.text.trim();
  const deliver = (opts.deliver ?? opts.text).trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (deliver.length > DM_MAX) return { ok: false, error: `Keep it under ${DM_MAX.toLocaleString("en-US")} characters.` };

  const load = () =>
    db.conversation.findUnique({
      where: { id: opts.conversationId },
      include: {
        socialAccount: true,
        comments: { select: { id: true, igCommentId: true, authorUsername: true, text: true, commentedAt: true }, orderBy: { commentedAt: "desc" } },
        directMessages: { select: { direction: true, sentAt: true, replyToCommentId: true } },
      },
    });
  const routeOf = (c: DmConvo): DmRoute => {
    if (!opts.commentId) {
      return threadAnswer(
        {
          starter: c.personUsername,
          comments: c.comments.map((x) => ({ id: x.id, author: x.authorUsername, text: x.text, at: x.commentedAt })),
          messages: c.directMessages.map((m) => ({ direction: m.direction, at: m.sentAt, replyToCommentId: m.replyToCommentId })),
        },
        c.socialAccount.username,
        new Date(),
        c.replyTargetId,
      ).dm;
    }
    const answered = c.directMessages.some((m) => m.direction === "OUT" && m.replyToCommentId === opts.commentId);
    const target = c.comments.find((x) => x.id === opts.commentId);
    const inWindow = !!target && Date.now() - target.commentedAt.getTime() < PRIVATE_REPLY_WINDOW_MS;
    return !answered && inWindow ? { kind: "private", commentId: opts.commentId } : null;
  };

  const convo = await load();
  if (!convo || !convo.comments.length) return { ok: false, error: "That comment is no longer here." };
  const account = convo.socialAccount;
  if (account.status !== "ACTIVE") return { ok: false, error: "Reconnect Instagram to reply.", needsReconnect: true };
  const NOT_ALLOWED: SendResult = { ok: false, error: "Instagram doesn't allow a DM to this person." };
  const first = routeOf(convo);
  if (!first) return NOT_ALLOWED;
  // One send per comment at a time; a direct DM locks the newest comment.
  const lockId = first.kind === "private" ? first.commentId : convo.comments[0].id;
  if (!(await lockComment(lockId))) return { ok: false, error: "A DM is already being sent." };

  try {
    // Re-check under the lock: a parallel send may have used the Private Reply meanwhile.
    const fresh = await load();
    const route = fresh ? routeOf(fresh) : null;
    if (!route || route.kind !== first.kind || (route.kind === "private" && route.commentId !== lockId)) return NOT_ALLOWED;
    if (route.kind === "direct" && !convo.dmRecipientId) return NOT_ALLOWED;

    let sent: { recipientId: string; messageId: string };
    try {
      const token = await getAccessToken(account);
      if (route.kind === "private") {
        const igCommentId = convo.comments.find((c) => c.id === route.commentId)!.igCommentId;
        sent = await sendPrivateReply(account.providerAccountId, igCommentId, deliver, token);
      } else {
        sent = await sendDirectMessage(account.providerAccountId, convo.dmRecipientId!, deliver, token);
      }
    } catch (err) {
      return await sendFailure(account.id, err, "DM");
    }

    await db.$transaction([
      db.directMessage.create({
        data: {
          conversationId: convo.id,
          direction: "OUT",
          text,
          source: opts.source,
          linkTitle: opts.link?.title ?? null,
          linkUrl: opts.link?.url ?? null,
          replyToCommentId: route.kind === "private" ? route.commentId : null,
          automationId: opts.automationId ?? null,
          remoteMessageId: sent.messageId,
        },
      }),
      db.conversation.update({
        where: { id: convo.id },
        data: { dmRecipientId: sent.recipientId, status: "SENT_DM", unread: false, draft: null, draftFromAi: false, replyTargetId: null },
      }),
    ]);
    return { ok: true };
  } finally {
    await unlockComment(lockId);
  }
}
