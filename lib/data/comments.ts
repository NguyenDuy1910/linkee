import "server-only";
import { z } from "zod";
import { classifyWithAi } from "@/lib/ai/classify";
import { AiError } from "@/lib/ai/openai";
import { aiUser, countToday, generateReply, QuotaError } from "@/lib/ai/replies";
import { loadReplyContext } from "@/lib/ai/thread-context";
import { fail, instagramAccount, isPro, iso, ok } from "@/lib/data/access";
import { applyAutomation, matchAutomation } from "@/lib/data/automations";
import { classify, DM_MAX, needsAnswer, REPLY_MAX, sameUser, threadAnswer, withMention, type ReplyMode, type ThreadFacts } from "@/lib/data/comment-rules";
import { getEntitlements, isAiAvailable } from "@/lib/data/settings";
import type { Category, Convo, ConvoEvent, Result, SentBy } from "@/lib/data/types";
import { db } from "@/lib/db";
import { Prisma, type ReplySource, type SocialAccount } from "@/lib/generated/prisma/client";
import { fetchRecentPosts, isOwnComment, sendDm as deliverDm, sendReply, type MediaComments, type SendResult } from "@/lib/instagram-comments";
import { enqueueJob, PermanentJobError, type JobHandler } from "@/lib/jobs";
import { getMedia, type InstagramApiComment, type InstagramMedia } from "@/lib/social/instagram";
import type { InstagramMessageEvent } from "@/lib/social/instagram-webhook";
import { describeMetaError, MetaApiError } from "@/lib/social/meta";
import { getAccessToken, noteProviderError, ReconnectRequiredError } from "@/lib/social/tokens";

/**
 * Comments: one conversation per comment thread, as Instagram shows it — the top-level comment, the
 * replies under it (other people's InstagramComment rows, your CommentReply rows) and DMs with the
 * person who started it. Comments arrive from the Instagram webhook and syncs
 * (`ingestInstagramComment`); replies and DMs go to Instagram (`lib/instagram-comments.ts`); AI
 * drafts come from OpenAI (`lib/ai`).
 */

const RECONNECT: Result<never> = { ok: false, error: "Reconnect Instagram to reply." };
const NOT_FOUND: Result<never> = { ok: false, error: "That comment is no longer here." };
/** "Check for new comments" pulls from Instagram at most this often per account. */
const SYNC_THROTTLE_MS = 60_000;

const BY: Record<ReplySource, SentBy> = { MANUAL: "YOU", AI: "AI_DRAFT", AUTO: "AUTO_REPLY", AUTOMATION: "AUTOMATION" };

// ───────────────────────────── Reading ─────────────────────────────

const convoInclude = {
  comments: {
    select: {
      id: true,
      text: true,
      authorUsername: true,
      parentIgCommentId: true,
      commentedAt: true,
      replies: { where: { status: "SENT" }, select: { id: true, text: true, source: true, sentAt: true, createdAt: true } },
    },
    orderBy: { commentedAt: "asc" },
  },
  directMessages: {
    select: { id: true, direction: true, text: true, source: true, linkTitle: true, linkUrl: true, sentAt: true, replyToCommentId: true },
    orderBy: { sentAt: "asc" },
  },
  socialAccount: { select: { username: true, status: true } },
} satisfies Prisma.ConversationInclude;

type ConvoRow = Prisma.ConversationGetPayload<{ include: typeof convoInclude }>;

/** What the thread rules (who to answer, DM route) need from a conversation row. */
function threadFacts(c: Pick<ConvoRow, "personUsername" | "comments" | "directMessages">): ThreadFacts {
  return {
    starter: c.personUsername,
    comments: c.comments.map((cm) => ({ id: cm.id, author: cm.authorUsername, text: cm.text, at: cm.commentedAt })),
    messages: c.directMessages.map((m) => ({ direction: m.direction, at: m.sentAt, replyToCommentId: m.replyToCommentId })),
  };
}

function toConvo(c: ConvoRow, pro: boolean, now: Date): Convo {
  const timeline: { t: number; e: ConvoEvent }[] = [];
  for (const cm of c.comments) {
    timeline.push({
      t: cm.commentedAt.getTime(),
      e: { id: cm.id, type: "COMMENT", text: cm.text, at: iso(cm.commentedAt), author: cm.authorUsername ?? c.personUsername, root: cm.parentIgCommentId === null },
    });
    for (const r of cm.replies) {
      const at = r.sentAt ?? r.createdAt;
      timeline.push({ t: at.getTime(), e: { id: r.id, type: "REPLY", text: r.text, at: iso(at), by: BY[r.source] } });
    }
  }
  for (const m of c.directMessages) {
    const at = iso(m.sentAt);
    timeline.push({
      t: m.sentAt.getTime(),
      e:
        m.direction === "IN"
          ? { id: m.id, type: "DM_IN", text: m.text, at }
          : {
              id: m.id,
              type: "DM_OUT",
              text: m.text,
              at,
              by: BY[m.source ?? "MANUAL"],
              link: m.linkUrl ? { title: m.linkTitle ?? m.linkUrl, url: m.linkUrl } : null,
            },
    });
  }
  // Stable sort keeps a comment ahead of a reply stamped the same instant.
  timeline.sort((a, b) => a.t - b.t);
  const draft = (text: string | null, fromAi: boolean) => (text && (pro || !fromAi) ? { text, fromAi } : null);
  const answer = threadAnswer(threadFacts(c), c.socialAccount.username, now, c.replyTargetId);
  return {
    id: c.id,
    userId: c.userId,
    postId: c.postId,
    person: c.personUsername,
    answerTo: c.status === "WAITING" ? answer.answerTo : null,
    answerCommentId: c.status === "WAITING" ? answer.commentId : null,
    dmAllowed: answer.dm !== null,
    category: c.category,
    categoryByYou: c.categoryByYou,
    status: c.status,
    unread: c.unread,
    events: timeline.map((x) => x.e),
    draft: draft(c.draft, c.draftFromAi),
  };
}

/** The user's conversations, newest first; `postId` narrows to one post. AI drafts are only shown on Pro. */
export async function listConvos(userId: string, postId?: string): Promise<Convo[]> {
  const [rows, pro] = await Promise.all([
    db.conversation.findMany({ where: { userId, ...(postId ? { postId } : {}) }, include: convoInclude, orderBy: { lastActivityAt: "desc" } }),
    isPro(userId),
  ]);
  const now = new Date();
  return rows.map((c) => toConvo(c, pro, now));
}

/** Whether AI drafts can be written at all (OPENAI_API_KEY set and AI on in Admin › Settings). */
export async function aiDraftsAvailable(): Promise<boolean> {
  return isAiAvailable();
}

/** People waiting for an answer, across every post (nav badge). */
export async function countWaiting(userId: string): Promise<number> {
  return db.conversation.count({ where: { userId, status: "WAITING" } });
}

/** The photo shown next to your replies: your page's profile photo, else your Instagram one. */
export async function getReplyAvatar(userId: string): Promise<string | null> {
  const [page, ig] = await Promise.all([db.bioPage.findUnique({ where: { userId }, select: { avatarUrl: true } }), instagramAccount(userId)]);
  return page?.avatarUrl ?? ig?.avatarUrl ?? null;
}

/** Where each post lives on Instagram (post id → permalink), for "View on Instagram". */
export async function getInstagramLinks(userId: string): Promise<Record<string, string>> {
  const targets = await db.postTarget.findMany({
    where: { post: { userId }, provider: "INSTAGRAM", status: "PUBLISHED", remoteUrl: { not: null } },
    select: { postId: true, remoteUrl: true },
  });
  return Object.fromEntries(targets.map((t) => [t.postId, t.remoteUrl as string]));
}

async function ownedConvo(userId: string, convoId: string) {
  return db.conversation.findFirst({ where: { id: convoId, userId }, include: { ...convoInclude, post: { select: { caption: true } } } });
}

// ───────────────────────────── AI drafts ─────────────────────────────

const modeSchema = z.enum(["public", "dm"]);

/** What the reply box says when no AI draft could be written. */
function aiDraftError(err: unknown): string {
  if (err instanceof QuotaError) {
    if (err.kind === "plan") return "AI drafts are part of Pro.";
    if (err.kind === "daily_limit") return "You've used today's AI drafts. Write your own reply.";
    if (err.kind === "not_configured") return "AI drafts aren't set up on this server yet. Write your own reply.";
    if (err.kind === "paused") return "AI drafts are paused right now. Write your own reply.";
    return err.message;
  }
  if (!(err instanceof AiError)) console.error("[comments] AI draft failed:", err instanceof Error ? err.message : err);
  return "Couldn't write an AI draft. Write your own, or try New draft.";
}

/**
 * Writes (or rewrites, for New draft) the AI draft for a reply box and stores it. Pro only; each
 * draft counts toward today's AI drafts. The AI sees the whole thread and answers the message the
 * box answers (a DM-style draft when that's the starter's DM); either way it can go out with Post or DM.
 */
export async function writeAiDraft(userId: string, convoId: string): Promise<Result<{ text: string; left: number }>> {
  const user = await aiUser(userId);
  if (!user?.entitlements.ai) return fail("AI drafts are part of Pro.");
  const convo = await ownedConvo(userId, convoId);
  if (!convo) return NOT_FOUND;
  if (convo.socialAccount.status !== "ACTIVE") return RECONNECT;
  const answer = threadAnswer(threadFacts(convo), convo.socialAccount.username, new Date(), convo.replyTargetId);
  // A clicked Reply drafts for that comment; otherwise the default (which may be the starter's DM).
  const picked = convo.replyTargetId && answer.commentId === convo.replyTargetId ? convo.replyTargetId : undefined;
  const context = await loadReplyContext(convo.id, { commentId: picked });
  if (!context) return NOT_FOUND;

  let text: string;
  try {
    const generated = await generateReply({ user, context: { ...context, picked: Boolean(picked) }, purpose: "SUGGESTION" });
    if (generated.skip) return fail("The AI left this one for you. Write your own reply.");
    // The box shows the @mention Post would add, so what you see is what goes out.
    text = withMention(generated.text, answer.answerTo).slice(0, REPLY_MAX);
  } catch (err) {
    return fail(aiDraftError(err));
  }
  await db.conversation.update({ where: { id: convo.id }, data: { draft: text, draftFromAi: true } });
  const used = await countToday(userId, "SUGGESTION");
  return ok({ text, left: Math.max(0, user.entitlements.aiSuggestionsPerDay - used) });
}

/** Keeps what the creator typed in a reply box (debounced by the UI). */
export async function saveReplyDraft(userId: string, convoId: string, text: string, fromAi: boolean): Promise<Result> {
  const value = typeof text === "string" && text.trim() ? text.slice(0, REPLY_MAX) : null;
  const updated = await db.conversation.updateMany({
    where: { id: convoId, userId },
    data: { draft: value, draftFromAi: value !== null && fromAi === true },
  });
  return updated.count ? ok(null) : NOT_FOUND;
}

/**
 * The creator clicked Reply on a comment in the thread: the box answers it from now on (AI draft,
 * Post, DM). Only another person's comment in this thread can be picked.
 */
export async function setReplyTarget(userId: string, convoId: string, commentId: string): Promise<Result<Convo>> {
  const convo = await ownedConvo(userId, convoId);
  if (!convo) return NOT_FOUND;
  const comment = convo.comments.find((c) => c.id === commentId);
  if (!comment || sameUser(comment.authorUsername, convo.socialAccount.username)) return fail("You can't reply to that comment.");
  const fresh = await db.conversation.update({ where: { id: convo.id }, data: { replyTargetId: commentId }, include: convoInclude });
  return ok(toConvo(fresh, await isPro(userId), new Date()));
}

// ───────────────────────────── Answering ─────────────────────────────

function checkText(text: string, mode: ReplyMode): string | null {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t) return "Write something first.";
  const max = mode === "dm" ? DM_MAX : REPLY_MAX;
  if (t.length > max) return `Keep it under ${max.toLocaleString("en-US")} characters.`;
  return null;
}

/** The comment a public reply answers, and the reply text with the @mention it needs in the thread. */
function publicReply(convo: Pick<ConvoRow, "personUsername" | "comments" | "directMessages" | "socialAccount" | "replyTargetId">, text: string) {
  const answer = threadAnswer(threadFacts(convo), convo.socialAccount.username, new Date(), convo.replyTargetId);
  return { commentId: answer.commentId ?? convo.comments.at(-1)?.id ?? null, text: withMention(text, answer.answerTo) };
}

async function send(userId: string, convoId: string, mode: ReplyMode, text: string, fromAi: boolean): Promise<Result<Convo>> {
  if (!modeSchema.safeParse(mode).success) return fail("Unknown reply mode.");
  const convo = await ownedConvo(userId, convoId);
  if (!convo) return NOT_FOUND;
  if (convo.socialAccount.status !== "ACTIVE") return RECONNECT;
  const bad = checkText(text, mode);
  if (bad) return fail(bad);
  const source: ReplySource = fromAi ? "AI" : "MANUAL";
  let sent: SendResult;
  if (mode === "dm") {
    sent = await deliverDm({ conversationId: convo.id, text, source });
  } else {
    const reply = publicReply(convo, text);
    if (!reply.commentId) return NOT_FOUND;
    sent = await sendReply({ commentId: reply.commentId, text: reply.text, source });
  }
  if (!sent.ok) return fail(sent.error);
  const fresh = await db.conversation.findUniqueOrThrow({ where: { id: convo.id }, include: convoInclude });
  return ok(toConvo(fresh, await isPro(userId), new Date()));
}

/** Public reply in the thread (under its top-level comment, @mentioning a replier when it answers one). */
export async function postReply(userId: string, convoId: string, text: string, opts: { fromAi: boolean }): Promise<Result<Convo>> {
  return send(userId, convoId, "public", text, opts.fromAi);
}

/** DM to the person (Instagram Private Reply, or a message inside the 24 hours after they wrote). */
export async function sendDm(userId: string, convoId: string, text: string, opts: { fromAi: boolean }): Promise<Result<Convo>> {
  return send(userId, convoId, "dm", text, opts.fromAi);
}

export async function skip(userId: string, convoId: string): Promise<Result> {
  const updated = await db.conversation.updateMany({ where: { id: convoId, userId }, data: { status: "SKIPPED", unread: false } });
  if (!updated.count) return NOT_FOUND;
  await db.instagramComment.updateMany({ where: { conversationId: convoId, status: "NEW" }, data: { status: "SKIPPED" } });
  return ok(null);
}

/** Undo for Skip. */
export async function unskip(userId: string, convoId: string): Promise<Result> {
  const convo = await db.conversation.findFirst({ where: { id: convoId, userId }, select: { status: true } });
  if (!convo) return NOT_FOUND;
  if (convo.status === "SKIPPED") {
    await db.$transaction([
      db.conversation.update({ where: { id: convoId }, data: { status: "WAITING" } }),
      db.instagramComment.updateMany({ where: { conversationId: convoId, status: "SKIPPED" }, data: { status: "NEW" } }),
    ]);
  }
  return ok(null);
}

const categorySchema = z.enum(["INTERESTED", "QUESTIONS", "FEEDBACK", "OTHER"]);

/** The creator corrects the category ("by you"); Undo passes `byYou: false` to restore the original. */
export async function setCategory(userId: string, convoId: string, category: Category, byYou = true): Promise<Result> {
  if (!categorySchema.safeParse(category).success) return fail("Unknown category.");
  const updated = await db.conversation.updateMany({ where: { id: convoId, userId }, data: { category, categoryByYou: byYou === true } });
  return updated.count ? ok(null) : NOT_FOUND;
}

export type PostAllItem = { convoId: string; ok: true } | { convoId: string; ok: false; error: string };

/**
 * Post all: posts the stored draft of each listed waiting thread on one post as a public reply,
 * one after another, and reports each. Pro only.
 */
export async function postAll(userId: string, postId: string, convoIds: string[]): Promise<Result<PostAllItem[]>> {
  if (!(await isPro(userId))) return fail("Post all is part of Pro.");
  const ig = await instagramAccount(userId);
  if (ig?.status !== "ACTIVE") return RECONNECT;
  const ids = Array.isArray(convoIds) ? convoIds.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
  const rows = await db.conversation.findMany({
    where: { id: { in: ids }, userId, postId, status: "WAITING", draft: { not: null } },
    select: { id: true },
  });
  const list = ids.filter((id) => rows.some((r) => r.id === id));
  if (!list.length) return fail("No replies are ready to post.");

  const results: PostAllItem[] = [];
  for (const id of list) {
    // Read again right before sending: an earlier Post all or a reply elsewhere may have answered it.
    const convo = await db.conversation.findUnique({ where: { id }, include: convoInclude });
    const text = convo?.draft?.trim();
    if (!convo || convo.status !== "WAITING" || !text) continue;
    const bad = checkText(text, "public");
    if (bad) {
      results.push({ convoId: id, ok: false, error: bad });
      continue;
    }
    const reply = publicReply(convo, text);
    if (!reply.commentId) continue;
    const sent = await sendReply({ commentId: reply.commentId, text: reply.text, source: convo.draftFromAi ? "AI" : "MANUAL" });
    results.push(sent.ok ? { convoId: id, ok: true } : { convoId: id, ok: false, error: sent.error });
    if (!sent.ok && sent.needsReconnect) break;
  }
  return ok(results);
}

// ───────────────────────────── New comments arriving ─────────────────────────────

/** A comment notification (webhook) or a comment found by a sync. */
export interface IncomingComment {
  /** The Instagram professional account that received it (`SocialAccount.providerAccountId`). */
  igAccountId: string;
  commentId: string;
  text: string;
  fromId: string | null;
  fromUsername: string | null;
  mediaId: string;
  /** Set for replies inside a comment thread. */
  parentId: string | null;
  occurredAt: Date;
}

/**
 * Stores a new comment on a connected account (webhook + sync). Idempotent: a comment already stored
 * is ignored. The account's own comments are skipped.
 */
export async function ingestInstagramComment(event: IncomingComment): Promise<void> {
  const account = await db.socialAccount.findUnique({
    where: { provider_providerAccountId: { provider: "INSTAGRAM", providerAccountId: event.igAccountId } },
  });
  if (account) await ingest(account, event, null);
}

type Tx = Prisma.TransactionClient;

/** Serializes work on one Instagram post so it is never created twice (webhook and sync race). */
const lockMedia = (tx: Tx, mediaId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ig-media:${mediaId}`}::text))`;

/**
 * The Linkee post for an Instagram post: the one published from Linkee or seen before, else a new
 * `source INSTAGRAM` post. Call under `lockMedia`. `fallbackAt` dates it when `media` is unknown.
 */
async function ensurePost(
  tx: Tx,
  account: SocialAccount,
  mediaId: string,
  media: InstagramMedia | null,
  fallbackAt: Date,
): Promise<{ id: string; caption: string; created: boolean }> {
  const target = await tx.postTarget.findFirst({
    where: { socialAccountId: account.id, remotePostId: mediaId },
    select: { postId: true, post: { select: { caption: true } } },
  });
  if (target) return { id: target.postId, caption: target.post.caption, created: false };
  const published = media?.timestamp ? new Date(media.timestamp) : fallbackAt;
  const post = await tx.post.create({
    data: {
      userId: account.userId,
      source: "INSTAGRAM",
      status: "SUBMITTED",
      caption: media?.caption ?? "",
      remoteThumbnailUrl: media?.thumbnailUrl ?? null,
      submittedAt: published,
      createdAt: published,
      targets: {
        create: {
          socialAccountId: account.id,
          provider: "INSTAGRAM",
          accountName: account.username ?? account.displayName,
          status: "PUBLISHED",
          remotePostId: mediaId,
          remoteUrl: media?.permalink ?? null,
          publishedAt: published,
        },
      },
    },
    select: { id: true, caption: true },
  });
  return { ...post, created: true };
}

/** A post found by a sync shows in Comments and Automations even before anyone comments. */
async function importPost(account: SocialAccount, media: InstagramMedia): Promise<void> {
  const { created } = await db.$transaction(async (tx) => {
    await lockMedia(tx, media.id);
    return ensurePost(tx, account, media.id, media, new Date());
  });
  if (!created) await refreshPost(account, media);
}

/**
 * Finds or creates the post (`ensurePost`) and the comment's thread (a reply joins its parent's
 * thread), stores the comment and — when it's the newest word in the thread and needs the creator
 * (`needsAnswer`: replies between other people don't) — reopens the thread (Waiting, unread, old
 * draft cleared) and starts the follow-ups: category (rules now, AI in the background), then a
 * matching automation, else Auto-reply. Returns whether a new comment was stored.
 */
async function ingest(account: SocialAccount, ev: IncomingComment, media: InstagramMedia | null): Promise<boolean> {
  if (isOwnComment(account, { igId: ev.fromId, username: ev.fromUsername })) return false;
  const author = ev.fromUsername ?? ev.fromId;
  if (!author) return false;
  const text = ev.text.trim();
  const at = ev.occurredAt;
  const ruled = classify(text);
  const isRoot = !ev.parentId;
  const threadKey = ev.parentId ?? ev.commentId;

  const stored = await db.$transaction(async (tx) => {
    await lockMedia(tx, ev.mediaId);
    if (await tx.instagramComment.findUnique({ where: { igCommentId: ev.commentId }, select: { id: true } })) return null;

    const { id: postId, caption, created: createdPost } = await ensurePost(tx, account, ev.mediaId, media, at);

    const existing = await tx.conversation.findUnique({
      where: { postId_threadKey: { postId, threadKey } },
      select: { id: true, categoryByYou: true, lastActivityAt: true, personUsername: true },
    });
    // The top-level comment names the thread; a thread first seen through a reply waits for it.
    const starter = isRoot ? author : (existing?.personUsername ?? author);
    // An older comment found by a sync joins the thread without reopening it.
    const newest = !existing || at >= existing.lastActivityAt;
    const reopen = newest && needsAnswer({ author, text }, starter, account.username);
    const reopenData = {
      status: "WAITING" as const,
      unread: true,
      draft: null,
      replyTargetId: null,
      draftFromAi: false,
      lastActivityAt: at,
      aiCategory: ruled,
      ...(existing?.categoryByYou ? {} : { category: ruled }),
    };
    const convo = existing
      ? await tx.conversation.update({
          where: { id: existing.id },
          data: { ...(reopen ? reopenData : newest ? { lastActivityAt: at } : {}), personUsername: starter },
          select: { id: true },
        })
      : await tx.conversation.create({
          data: {
            userId: account.userId,
            socialAccountId: account.id,
            postId,
            threadKey,
            personUsername: starter,
            ...reopenData,
            ...(reopen ? {} : { status: "REPLIED" as const, unread: false }),
            category: ruled,
          },
          select: { id: true },
        });

    const comment = await tx.instagramComment.create({
      data: {
        socialAccountId: account.id,
        conversationId: convo.id,
        igCommentId: ev.commentId,
        igMediaId: ev.mediaId,
        parentIgCommentId: ev.parentId,
        mediaCaption: media?.caption ?? (caption || null),
        mediaPermalink: media?.permalink ?? null,
        mediaThumbnailUrl: media?.thumbnailUrl ?? null,
        authorUsername: ev.fromUsername,
        authorIgId: ev.fromId,
        text,
        commentedAt: at,
        ...(reopen ? {} : { status: "REPLIED" as const }),
      },
      select: { id: true },
    });
    return { commentId: comment.id, postId, reopen, createdPost };
  });
  if (!stored) return false;

  if (stored.createdPost && !media) {
    await enqueueJob("instagram.mediaDetails", { socialAccountId: account.id, mediaId: ev.mediaId }, { dedupeKey: `ig-media:${account.id}:${ev.mediaId}`, maxAttempts: 3 });
  }
  if (!stored.reopen || account.status !== "ACTIVE") return true;

  // A locked account keeps its comments, but nothing answers or classifies them.
  const user = await db.user.findUnique({ where: { id: account.userId }, select: { plan: true, lockedAt: true } });
  if (!user || user.lockedAt) return true;
  const automation = await matchAutomation(account.userId, { postId: stored.postId, text, at });
  if (automation) await applyAutomation(stored.commentId, automation.id);
  if ((await getEntitlements(user.plan)).ai && (await isAiAvailable())) {
    await enqueueJob(
      "instagram.classify",
      { commentId: stored.commentId, autoReply: !automation && account.autoReplyEnabled },
      { dedupeKey: `ig-classify:${ev.commentId}`, maxAttempts: 3 },
    );
  }
  return true;
}

/**
 * A DM from a person (webhook `messages`): joins the newest thread they started (or already DM with)
 * on this account as DM_IN and puts it back in Waiting. DMs from people with no thread are ignored.
 */
export async function ingestInstagramMessage(ev: InstagramMessageEvent): Promise<void> {
  const account = await db.socialAccount.findUnique({
    where: { provider_providerAccountId: { provider: "INSTAGRAM", providerAccountId: ev.igAccountId } },
    select: { id: true },
  });
  if (!account) return;
  const convo = await db.conversation.findFirst({
    where: {
      socialAccountId: account.id,
      OR: [{ dmRecipientId: ev.senderId }, { comments: { some: { authorIgId: ev.senderId, parentIgCommentId: null } } }],
    },
    orderBy: { lastActivityAt: "desc" },
    select: { id: true, dmRecipientId: true, lastActivityAt: true },
  });
  if (!convo) return;
  try {
    await db.$transaction([
      db.directMessage.create({
        data: { conversationId: convo.id, direction: "IN", text: ev.text, remoteMessageId: ev.messageId, sentAt: ev.sentAt },
      }),
      db.conversation.update({
        where: { id: convo.id },
        data: {
          dmRecipientId: convo.dmRecipientId ?? ev.senderId,
          status: "WAITING",
          unread: true,
          draft: null,
          replyTargetId: null,
          draftFromAi: false,
          lastActivityAt: ev.sentAt > convo.lastActivityAt ? ev.sentAt : convo.lastActivityAt,
        },
      }),
    ]);
  } catch (err) {
    // Meta retries deliveries; the message is already stored.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return;
    throw err;
  }
}

/**
 * Our own reply found by a sync (posted in the Instagram app or by Linkee): shown in the thread of
 * the comment it sits under. When it's newer than everything waiting in the thread, the thread is answered.
 */
async function recordOwnReply(account: SocialAccount, c: InstagramApiComment): Promise<void> {
  if (!c.parentId) return;
  const parent = await db.instagramComment.findUnique({
    where: { igCommentId: c.parentId },
    select: { id: true, socialAccountId: true, conversationId: true, conversation: { select: { lastActivityAt: true } } },
  });
  if (!parent || parent.socialAccountId !== account.id) return;
  const sentAt = c.timestamp ? new Date(c.timestamp) : new Date();
  const { count } = await db.commentReply.createMany({
    data: [{ commentId: parent.id, text: c.text, source: "MANUAL", status: "SENT", remoteReplyId: c.id, sentAt }],
    skipDuplicates: true,
  });
  if (!count || !parent.conversationId) return;
  await db.instagramComment.updateMany({ where: { conversationId: parent.conversationId, status: "NEW", commentedAt: { lte: sentAt } }, data: { status: "REPLIED" } });
  if (parent.conversation && sentAt >= parent.conversation.lastActivityAt) {
    await db.conversation.updateMany({ where: { id: parent.conversationId, status: "WAITING" }, data: { status: "REPLIED", unread: false } });
  }
}

/** Keeps an Instagram-sourced post's caption and cover fresh (Instagram's image URLs expire). */
async function refreshPost(account: SocialAccount, media: InstagramMedia): Promise<void> {
  const where = { targets: { some: { socialAccountId: account.id, remotePostId: media.id } } };
  await db.post.updateMany({
    where: { ...where, source: "INSTAGRAM" },
    data: {
      caption: media.caption ?? "",
      remoteThumbnailUrl: media.thumbnailUrl,
      ...(media.timestamp ? { createdAt: new Date(media.timestamp), submittedAt: new Date(media.timestamp) } : {}),
    },
  });
  if (media.permalink) {
    await db.postTarget.updateMany({ where: { socialAccountId: account.id, remotePostId: media.id, remoteUrl: null }, data: { remoteUrl: media.permalink } });
  }
}

type SyncOutcome = { ok: true; count: number; newest: { postId: string; caption: string } | null } | { ok: false; error: string; transient: boolean };

/** Pulls the latest posts (with or without comments) and their comments into Comments. */
async function syncAccount(account: SocialAccount): Promise<SyncOutcome> {
  let pulled: MediaComments[];
  try {
    pulled = await fetchRecentPosts(account);
  } catch (err) {
    const needsReconnect = await noteProviderError(account.id, err);
    if (needsReconnect || err instanceof ReconnectRequiredError) return { ok: false, error: "Reconnect Instagram to check for new comments.", transient: false };
    if (err instanceof MetaApiError) {
      return { ok: false, error: `Couldn't check for new comments: ${describeMetaError(err)}`, transient: err.isTransient };
    }
    throw err;
  }

  let count = 0;
  let newest: { at: Date; commentId: string } | null = null;
  for (const { media, comments } of pulled) {
    await importPost(account, media);
    for (const c of comments) {
      if (isOwnComment(account, { igId: c.fromId, username: c.username })) {
        await recordOwnReply(account, c);
        continue;
      }
      const at = c.timestamp ? new Date(c.timestamp) : new Date();
      const ev: IncomingComment = { igAccountId: account.providerAccountId, commentId: c.id, text: c.text, fromId: c.fromId, fromUsername: c.username, mediaId: media.id, parentId: c.parentId, occurredAt: at };
      if (await ingest(account, ev, media)) {
        count += 1;
        if (!newest || at > newest.at) newest = { at, commentId: c.id };
      }
    }
  }
  await db.socialAccount.update({ where: { id: account.id }, data: { lastSyncedAt: new Date() } });

  if (!newest) return { ok: true, count, newest: null };
  const row = await db.instagramComment.findUnique({
    where: { igCommentId: newest.commentId },
    select: { conversation: { select: { postId: true, post: { select: { caption: true } } } } },
  });
  return { ok: true, count, newest: row?.conversation ? { postId: row.conversation.postId, caption: row.conversation.post.caption } : null };
}

/** Check for new comments: pulls from Instagram now (at most once a minute). */
export async function checkForNewComments(userId: string): Promise<Result<{ count: number; postId: string | null; caption: string | null }>> {
  const ig = await instagramAccount(userId);
  if (!ig || ig.status !== "ACTIVE") return RECONNECT;
  if (ig.lastSyncedAt && Date.now() - ig.lastSyncedAt.getTime() < SYNC_THROTTLE_MS) return ok({ count: 0, postId: null, caption: null });
  const res = await syncAccount(ig);
  if (!res.ok) return fail(res.error);
  return ok({ count: res.count, postId: res.newest?.postId ?? null, caption: res.newest?.caption ?? null });
}

// ───────────────────────────── Jobs ─────────────────────────────

const syncSchema = z.object({ socialAccountId: z.string().min(1) });

/** Job "instagram.sync": pulls recent posts and comments (after connecting or reconnecting Instagram). */
export const handleInstagramSync: JobHandler = async (payload) => {
  const parsed = syncSchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid sync payload");
  const account = await db.socialAccount.findUnique({ where: { id: parsed.data.socialAccountId } });
  if (!account || account.provider !== "INSTAGRAM" || account.status !== "ACTIVE") return;
  const res = await syncAccount(account);
  if (!res.ok && res.transient) throw new Error(res.error);
  if (!res.ok) console.warn(`[instagram] sync for ${account.id} stopped: ${res.error}`);
};

const mediaSchema = z.object({ socialAccountId: z.string().min(1), mediaId: z.string().min(1) });

/** Job "instagram.mediaDetails": caption, cover and permalink for a post first seen through a comment webhook. */
export const handleMediaDetails: JobHandler = async (payload) => {
  const parsed = mediaSchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid media payload");
  const account = await db.socialAccount.findUnique({ where: { id: parsed.data.socialAccountId } });
  if (!account || account.status !== "ACTIVE") return;
  let media: InstagramMedia;
  try {
    media = await getMedia(parsed.data.mediaId, await getAccessToken(account));
  } catch (err) {
    if (await noteProviderError(account.id, err)) return;
    if (err instanceof MetaApiError && err.isTransient) throw err;
    throw new PermanentJobError(err instanceof Error ? err.message : String(err));
  }
  await refreshPost(account, media);
  await db.instagramComment.updateMany({
    where: { socialAccountId: account.id, igMediaId: media.id },
    data: { mediaCaption: media.caption, mediaPermalink: media.permalink, mediaThumbnailUrl: media.thumbnailUrl },
  });
};

const classifySchema = z.object({ commentId: z.string().min(1), autoReply: z.boolean().default(false) });

/**
 * Job "instagram.classify": the AI's category for a new comment (the rules' guess is shown until
 * then; a category set by you is kept). Then simple feedback goes to Auto-reply when it's on.
 */
export const handleClassifyComment: JobHandler = async (payload, job) => {
  const parsed = classifySchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid classify payload");
  const { commentId, autoReply } = parsed.data;
  const comment = await db.instagramComment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      igCommentId: true,
      text: true,
      socialAccountId: true,
      mediaCaption: true,
      socialAccount: { select: { userId: true, provider: true } },
      conversation: { select: { id: true, comments: { select: { id: true }, orderBy: { commentedAt: "desc" }, take: 1 } } },
    },
  });
  if (!comment?.conversation || comment.conversation.comments[0]?.id !== comment.id) return;
  const user = await aiUser(comment.socialAccount.userId);
  if (!user) return;

  try {
    const category = await classifyWithAi({
      user,
      provider: comment.socialAccount.provider,
      socialAccountId: comment.socialAccountId,
      commentId,
      text: comment.text,
      caption: comment.mediaCaption,
    });
    await db.$transaction([
      db.conversation.update({ where: { id: comment.conversation.id }, data: { aiCategory: category } }),
      db.conversation.updateMany({ where: { id: comment.conversation.id, categoryByYou: false }, data: { category } }),
    ]);
  } catch (err) {
    // Without the AI's answer the rules' category stands; only a passing outage is worth a retry.
    const retry = err instanceof AiError && err.isTransient && job.attempts < job.maxAttempts;
    if (retry) throw err;
    if (!(err instanceof QuotaError) && !(err instanceof AiError)) throw err;
    console.warn(`[classify] ${commentId}: kept the rules' category (${err.message})`);
  }

  if (!autoReply) return;
  const convo = await db.conversation.findUnique({ where: { id: comment.conversation.id }, select: { category: true, status: true } });
  if (convo?.category === "FEEDBACK" && convo.status === "WAITING") {
    await enqueueJob("instagram.autoReply", { commentId }, { dedupeKey: `ig-auto-reply:${comment.igCommentId}`, maxAttempts: 4 });
  }
};
