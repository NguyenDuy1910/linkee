import "server-only";
import { z } from "zod";
import { autoReplyBlockers } from "@/lib/ai/auto-reply";
import { countToday, getAiSettings } from "@/lib/ai/replies";
import { normalizeUrl } from "@/lib/bio";
import { fail, instagramAccount, isPro, iso, ok } from "@/lib/data/access";
import {
  ABOUT_YOU_MAX,
  AUTOMATION_LINK_TITLE_MAX,
  AUTOMATION_MAX_REPLIES,
  AUTOMATION_NAME_MAX,
  DM_MAX,
  dmWithLink,
  LANGUAGES,
  normalizeKeyword,
  pickAutomation,
} from "@/lib/data/automation-rules";
import { PRIVATE_REPLY_WINDOW_MS } from "@/lib/data/comment-rules";
import type { AiUsageToday, Automation, ReplyStyle, Result } from "@/lib/data/types";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Automation as AutomationRow } from "@/lib/generated/prisma/client";
import { sendDm, sendReply } from "@/lib/instagram-comments";
import { enqueueJob, isWorkerHealthy, PermanentJobError, type JobHandler } from "@/lib/jobs";
import { getEntitlements } from "@/lib/data/settings";

/**
 * Automations: Comment to DM (keyword → public reply + Private Reply with a tracked link), Auto-reply
 * (the switch on the Instagram account) and Reply style (AiSettings). Pro only.
 */

const PRO_ONLY: Result<never> = { ok: false, error: "Automations are part of Pro." };
const GONE: Result<never> = { ok: false, error: "This automation no longer exists." };
/** Deleted automations stay restorable (Undo) this long; the daily purge removes them after. */
const TRASH_MS = 7 * 86_400_000;

function titleFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** The link a DM carries: /go/a/<id> counts the click, then redirects to the automation's link. */
const trackedUrl = (automationId: string) => `${env().APP_URL}/go/a/${automationId}`;

function toAutomation(a: AutomationRow): Automation {
  return {
    id: a.id,
    userId: a.userId,
    name: a.name,
    keywords: a.keywords,
    posts: a.anyPost ? "ANY" : a.postIds,
    replies: a.replies,
    dm: a.dm,
    link: a.linkUrl ? { title: a.linkTitle || titleFromUrl(a.linkUrl), url: a.linkUrl } : null,
    on: a.on,
    stats: { triggered: a.triggered, dmsSent: a.dmsSent, clicks: a.clicks },
    createdAt: iso(a.createdAt),
  };
}

// ───────────────────────────── Comment to DM ─────────────────────────────

export async function listAutomations(userId: string): Promise<Automation[]> {
  const rows = await db.automation.findMany({ where: { userId, deletedAt: null }, orderBy: { createdAt: "desc" } });
  return rows.map(toAutomation);
}

export interface AutomationInput {
  id?: string;
  name: string;
  keywords: string[];
  posts: "ANY" | string[];
  /** Empty = no public reply */
  replies: string[];
  dm: string;
  link: { title: string; url: string } | null;
}

const inputSchema = z.object({
  id: z.string().max(64).optional(),
  name: z.string().max(AUTOMATION_NAME_MAX),
  keywords: z.array(z.string().max(60)).max(20),
  posts: z.union([z.literal("ANY"), z.array(z.string().max(64)).max(100)]),
  replies: z.array(z.string().max(DM_MAX * 3)).max(AUTOMATION_MAX_REPLIES),
  dm: z.string().max(DM_MAX * 3),
  link: z.object({ title: z.string().max(AUTOMATION_LINK_TITLE_MAX), url: z.string().max(2000) }).nullable(),
});

/** First other live automation of the user that already uses one of `keywords`. */
async function keywordTaken(userId: string, keywords: string[], exceptId?: string) {
  const other = await db.automation.findFirst({
    where: { userId, deletedAt: null, keywords: { hasSome: keywords }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { name: true, keywords: true },
  });
  return other ? { keyword: keywords.find((k) => other.keywords.includes(k))!, name: other.name } : null;
}

/** Field errors use the editor's field names: keywords, posts, replies, dm, linkUrl. */
export async function saveAutomation(userId: string, raw: AutomationInput): Promise<Result<Automation>> {
  if (!(await isPro(userId))) return PRO_ONLY;
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return fail("Check the highlighted fields.");
  const input = parsed.data;
  const fieldErrors: Record<string, string> = {};

  const keywords: string[] = [];
  for (const k of input.keywords) {
    const n = normalizeKeyword(k);
    if (!n) continue;
    if ("error" in n) {
      fieldErrors.keywords = n.error;
      break;
    }
    if (!keywords.includes(n.keyword)) keywords.push(n.keyword);
  }
  if (!fieldErrors.keywords) {
    const taken = keywords.length ? await keywordTaken(userId, keywords, input.id) : null;
    if (!keywords.length) fieldErrors.keywords = "Add at least one keyword";
    else if (taken) fieldErrors.keywords = `${taken.keyword} is already used by “${taken.name}”`;
  }

  let postIds: string[] = [];
  if (input.posts !== "ANY") {
    const mine = await db.post.findMany({ where: { userId, id: { in: input.posts } }, select: { id: true } });
    postIds = input.posts.filter((id) => mine.some((p) => p.id === id));
    if (!postIds.length) fieldErrors.posts = "Choose at least one post, or Any post";
  }
  const replies = input.replies.map((r) => r.trim()).filter(Boolean);
  if (input.replies.length && !replies.length) fieldErrors.replies = "Write a reply, or turn the public reply off";

  let link: { title: string; url: string } | null = null;
  if (input.link?.url.trim()) {
    const url = normalizeUrl(input.link.url);
    if (!url) fieldErrors.linkUrl = "Enter a valid web address";
    else link = { title: input.link.title.trim() || titleFromUrl(url), url };
  } else if (input.link?.title.trim()) fieldErrors.linkUrl = "Add a URL for this link, or clear the title";

  const dm = input.dm.trim();
  // What Instagram receives includes the tracked link (ids are 25 characters).
  const delivered = dmWithLink(dm, link ? { title: link.title, url: trackedUrl("x".repeat(25)) } : null);
  if (!dm) fieldErrors.dm = "Write the DM";
  else if (dm.length > DM_MAX) fieldErrors.dm = `Keep the DM under ${DM_MAX.toLocaleString("en-US")} characters`;
  else if (delivered.length > DM_MAX) fieldErrors.dm = `Keep the DM and its link under ${DM_MAX.toLocaleString("en-US")} characters`;
  if (Object.keys(fieldErrors).length) return fail("Check the highlighted fields.", fieldErrors);

  const data = {
    name: input.name.trim() || `${keywords[0]} keyword`,
    keywords,
    anyPost: input.posts === "ANY",
    postIds,
    replies,
    dm,
    linkTitle: link?.title ?? null,
    linkUrl: link?.url ?? null,
  };
  if (input.id) {
    const updated = await db.automation.updateMany({ where: { id: input.id, userId, deletedAt: null }, data });
    if (!updated.count) return GONE;
    return ok(toAutomation(await db.automation.findUniqueOrThrow({ where: { id: input.id } })));
  }
  return ok(toAutomation(await db.automation.create({ data: { userId, ...data } })));
}

export async function deleteAutomation(userId: string, automationId: string): Promise<Result<Automation>> {
  const updated = await db.automation.updateMany({ where: { id: automationId, userId, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!updated.count) return GONE;
  return ok(toAutomation(await db.automation.findUniqueOrThrow({ where: { id: automationId } })));
}

/** Undo for Delete. */
export async function restoreAutomation(userId: string, automationId: string): Promise<Result> {
  const a = await db.automation.findFirst({ where: { id: automationId, userId, deletedAt: { not: null } } });
  if (!a) return fail("Can't undo this.");
  const taken = await keywordTaken(userId, a.keywords, a.id);
  if (taken) return fail(`Can't undo: ${taken.keyword} is now used by “${taken.name}”.`);
  await db.automation.update({ where: { id: a.id }, data: { deletedAt: null } });
  return ok(null);
}

export async function setAutomationOn(userId: string, automationId: string, on: boolean): Promise<Result<Automation>> {
  if (!(await isPro(userId))) return PRO_ONLY;
  const updated = await db.automation.updateMany({ where: { id: automationId, userId, deletedAt: null }, data: { on: on === true } });
  if (!updated.count) return GONE;
  return ok(toAutomation(await db.automation.findUniqueOrThrow({ where: { id: automationId } })));
}

/**
 * The automation that answers a new comment, if any: Pro, automation on, post in scope, a keyword as
 * a whole word (any case), the comment newer than the automation and still inside the 7 days
 * Instagram allows a Private Reply. One automation per comment.
 */
export async function matchAutomation(userId: string, comment: { postId: string; text: string; at: Date }): Promise<Automation | null> {
  if (Date.now() - comment.at.getTime() >= PRIVATE_REPLY_WINDOW_MS) return null;
  if (!(await isPro(userId))) return null;
  const rows = await db.automation.findMany({ where: { userId, deletedAt: null, on: true } });
  const hit = pickAutomation(rows, comment);
  return hit ? toAutomation(hit) : null;
}

/**
 * Answers a comment with an automation: counts it as triggered once and queues the sends (public reply
 * variant + Private Reply DM). Returns false when this comment was already handed to an automation.
 */
export async function applyAutomation(commentId: string, automationId: string): Promise<boolean> {
  const queued = await enqueueJob("automation.apply", { commentId, automationId }, { dedupeKey: `automation:${commentId}`, maxAttempts: 4 });
  if (queued) await db.automation.update({ where: { id: automationId }, data: { triggered: { increment: 1 } } });
  return queued;
}

const applySchema = z.object({ commentId: z.string().min(1), automationId: z.string().min(1) });

/**
 * Job "automation.apply". Idempotent: a public reply already on the comment and a Private Reply
 * already sent for it are never repeated on retry.
 */
export const handleApplyAutomation: JobHandler = async (payload) => {
  const parsed = applySchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid automation payload");
  const { commentId, automationId } = parsed.data;
  const [automation, comment] = await Promise.all([
    db.automation.findUnique({ where: { id: automationId } }),
    db.instagramComment.findUnique({
      where: { id: commentId },
      include: { socialAccount: { include: { user: { select: { plan: true, lockedAt: true } } } } },
    }),
  ]);
  if (!automation || automation.deletedAt || !automation.on || !comment?.conversationId) return;
  const account = comment.socialAccount;
  if (account.userId !== automation.userId || account.user.lockedAt || account.status !== "ACTIVE") return;
  if (!(await getEntitlements(account.user.plan)).ai) return;

  if (automation.replies.length && comment.status !== "REPLIED") {
    const text = automation.replies[Math.floor(Math.random() * automation.replies.length)];
    const sent = await sendReply({ commentId, text, source: "AUTOMATION", automationId, once: true });
    if (!sent.ok && sent.transient) throw new Error(sent.error);
    if (!sent.ok) console.warn(`[automation] ${automationId}: public reply to ${commentId} failed: ${sent.error}`);
  }

  const dmSent = await db.directMessage.findFirst({ where: { replyToCommentId: commentId, direction: "OUT" }, select: { id: true } });
  if (dmSent) return;
  const link = automation.linkUrl ? { title: automation.linkTitle || titleFromUrl(automation.linkUrl), url: automation.linkUrl } : null;
  const sent = await sendDm({
    conversationId: comment.conversationId,
    commentId,
    text: automation.dm,
    deliver: dmWithLink(automation.dm, link ? { title: link.title, url: trackedUrl(automation.id) } : null),
    link,
    source: "AUTOMATION",
    automationId,
  });
  if (sent.ok) {
    await db.automation.update({ where: { id: automationId }, data: { dmsSent: { increment: 1 } } });
    return;
  }
  if (sent.transient) throw new Error(sent.error);
  console.warn(`[automation] ${automationId}: DM for ${commentId} not sent: ${sent.error}`);
};

/**
 * /go/a/<id>: the link behind an automation DM. Returns where to send the visitor (null when the
 * automation is gone or has no link) and counts the click when `count` (not a bot or link preview).
 */
export async function countAutomationClick(automationId: string, count: boolean): Promise<string | null> {
  const a = await db.automation.findFirst({
    where: { id: automationId, deletedAt: null, linkUrl: { not: null }, user: { lockedAt: null } },
    select: { linkUrl: true },
  });
  if (!a?.linkUrl) return null;
  if (count) await db.automation.update({ where: { id: automationId }, data: { clicks: { increment: 1 } } });
  return a.linkUrl;
}

/** Daily job "automations.purge": deleted automations past their Undo window are removed for good. */
export async function purgeDeletedAutomations(): Promise<void> {
  await db.automation.deleteMany({ where: { deletedAt: { lt: new Date(Date.now() - TRASH_MS) } } });
}

// ───────────────────────────── Reply style ─────────────────────────────

const DEFAULT_STYLE: ReplyStyle = { tone: "FRIENDLY", language: "auto", aboutYou: "", wordsToSkip: [] };

export async function getReplyStyle(userId: string): Promise<ReplyStyle> {
  const s = await db.aiSettings.findUnique({ where: { userId } });
  return s ? { tone: s.tone, language: s.language, aboutYou: s.brandContext, wordsToSkip: s.skipKeywords } : DEFAULT_STYLE;
}

const styleSchema = z.object({
  tone: z.enum(["FRIENDLY", "PROFESSIONAL", "PLAYFUL"]),
  language: z.string().refine((l) => LANGUAGES.some(([id]) => id === l), "Choose a language"),
  aboutYou: z.string().trim().max(ABOUT_YOU_MAX, `Keep this under ${ABOUT_YOU_MAX} characters`),
  wordsToSkip: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(50),
});

export async function saveReplyStyle(userId: string, input: ReplyStyle): Promise<Result<ReplyStyle>> {
  if (!(await isPro(userId))) return PRO_ONLY;
  const parsed = styleSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(issue.message, { [String(issue.path[0])]: issue.message });
  }
  const style: ReplyStyle = { ...parsed.data, wordsToSkip: [...new Set(parsed.data.wordsToSkip)] };
  const data = { tone: style.tone, language: style.language, brandContext: style.aboutYou, skipKeywords: style.wordsToSkip };
  await db.aiSettings.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return ok(style);
}

// ───────────────────────────── Auto-reply + usage ─────────────────────────────

/** Effective switch: on only for Pro with Instagram connected and Auto-reply turned on. */
export async function getAutoReply(userId: string): Promise<boolean> {
  const ig = await instagramAccount(userId);
  return !!ig && ig.status === "ACTIVE" && ig.autoReplyEnabled && (await isPro(userId));
}

/** Turning it on needs Pro, AI configured, Instagram connected with real-time updates, and the worker running. */
export async function setAutoReply(userId: string, on: boolean): Promise<Result<boolean>> {
  const pro = await isPro(userId);
  if (!pro) return PRO_ONLY;
  const ig = await instagramAccount(userId);
  if (!ig) return fail("Connect Instagram first");
  if (on) {
    if (ig.status !== "ACTIVE") return fail("Reconnect Instagram first");
    const blockers = await autoReplyBlockers(ig, { entitlements: await getEntitlements("PRO") }, await isWorkerHealthy());
    if (blockers.length) return fail(blockers[0]);
    // Make sure the Reply style the AI writes in exists.
    await getAiSettings(userId);
  }
  await db.socialAccount.update({ where: { id: ig.id }, data: { autoReplyEnabled: on === true } });
  return ok(on === true);
}

export async function getUsageToday(userId: string): Promise<AiUsageToday> {
  const [aiDrafts, autoReplies] = await Promise.all([countToday(userId, "SUGGESTION"), countToday(userId, "AUTO_REPLY")]);
  return { aiDrafts, autoReplies };
}
