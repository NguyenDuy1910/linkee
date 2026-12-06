import "server-only";
import { z } from "zod";
import { AiError } from "@/lib/ai/openai";
import { aiUser, generateReply, getAiSettings, QuotaError, type GeneratedReply } from "@/lib/ai/replies";
import { loadReplyContext } from "@/lib/ai/thread-context";
import { db } from "@/lib/db";
import { isAiAvailable } from "@/lib/data/settings";
import { isOwnComment, sendReply } from "@/lib/instagram-comments";
import { isAiConfigured } from "@/lib/env";
import type { ConnectionStatus } from "@/lib/generated/prisma/client";
import { PermanentJobError, type JobHandler } from "@/lib/jobs";

/** Auto-replies only answer fresh comments. */
export const AUTO_REPLY_MAX_AGE_MS = 24 * 60 * 60_000;

/**
 * Unmet prerequisites for turning Auto-reply on (empty = allowed); the Auto-reply switch in
 * Automations shows the first one.
 */
export async function autoReplyBlockers(
  account: { status: ConnectionStatus; webhooksSubscribed: boolean },
  user: { entitlements: { ai: boolean } },
  workerHealthy: boolean,
): Promise<string[]> {
  const reasons: string[] = [];
  if (!user.entitlements.ai) reasons.push("Auto-replies are part of Linkee Pro.");
  if (!(await isAiAvailable())) {
    reasons.push(isAiConfigured() ? "AI is paused right now, so Auto-reply can't run." : "AI isn't configured on this server (OPENAI_API_KEY).");
  }
  if (account.status !== "ACTIVE") reasons.push("Reconnect this account first.");
  if (!account.webhooksSubscribed) {
    reasons.push("Real-time comment updates aren't active for this account. They need a Live Meta app with Advanced Access for comments; reconnect once that's approved.");
  }
  if (!workerHealthy) reasons.push("The background worker isn't running, so replies couldn't be sent.");
  return reasons;
}

// ───────────────────────────── Pure filters ─────────────────────────────

const URL_PATTERN = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|co|ly|me|link|info|xyz|shop|site|top|ru|biz|click|online|store)\b/i;

/** Reason a comment looks like spam, or null. Cheap heuristics only; no AI involved. */
export function spamReason(text: string): string | null {
  if (URL_PATTERN.test(text)) return "contains a link";
  if ((text.match(/@[\w.]+/g) ?? []).length >= 3) return "mentions 3 or more accounts";
  if (/(.)\1{7,}/u.test(text)) return "repeats a character 8+ times";
  return null;
}

export function letterCount(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

/** First skip keyword contained in the text (case-insensitive), or null. */
export function matchedSkipKeyword(text: string, keywords: readonly string[]): string | null {
  const haystack = text.toLocaleLowerCase();
  return keywords.find((k) => k.trim() && haystack.includes(k.trim().toLocaleLowerCase())) ?? null;
}

// ───────────────────────────── Job handler ─────────────────────────────

const payloadSchema = z.object({ commentId: z.string().min(1) });

function skip(commentId: string, reason: string): void {
  console.info(`[auto-reply] ${commentId}: skipped (${reason})`);
}

/**
 * Job "instagram.autoReply": answers a simple comment (Feedback) that's still waiting, in the
 * creator's Reply style. Cheap filters first, then one AI call and a duplicate-safe send. Anything
 * it leaves stays Waiting in Comments.
 */
export const handleAutoReply: JobHandler = async (payload) => {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("Invalid auto-reply payload");
  const { commentId } = parsed.data;

  const comment = await db.instagramComment.findUnique({
    where: { id: commentId },
    include: {
      socialAccount: true,
      conversation: {
        select: { id: true, status: true, category: true, comments: { select: { id: true }, orderBy: { commentedAt: "desc" }, take: 1 } },
      },
    },
  });
  if (!comment?.conversation) return skip(commentId, "comment not found");
  const convo = comment.conversation;
  const account = comment.socialAccount;
  if (account.status !== "ACTIVE") return skip(commentId, "account needs reconnect");
  if (!account.autoReplyEnabled) return skip(commentId, "auto-reply off");
  const user = await aiUser(account.userId);
  if (!user) return skip(commentId, "user gone or locked");
  if (!user.entitlements.ai) return skip(commentId, "plan without AI");
  if (comment.status !== "NEW" || convo.status !== "WAITING") return skip(commentId, "already handled");
  if (convo.comments[0]?.id !== comment.id) return skip(commentId, "a newer comment arrived");
  if (convo.category !== "FEEDBACK") return skip(commentId, "not simple feedback");
  if (comment.parentIgCommentId) return skip(commentId, "thread reply");
  if (isOwnComment(account, { igId: comment.authorIgId, username: comment.authorUsername })) return skip(commentId, "own comment");
  if (Date.now() - comment.commentedAt.getTime() > AUTO_REPLY_MAX_AGE_MS) return skip(commentId, "older than 24h");
  if (letterCount(comment.text) < 2) return skip(commentId, "too short");
  const spam = spamReason(comment.text);
  if (spam) return skip(commentId, `spam: ${spam}`);
  const settings = await getAiSettings(user.id);
  if (matchedSkipKeyword(comment.text, settings.skipKeywords)) return skip(commentId, "skip keyword");

  const context = await loadReplyContext(convo.id, { commentId });
  if (!context) return skip(commentId, "comment not found");
  let generated: GeneratedReply;
  try {
    generated = await generateReply({ user, context, purpose: "AUTO_REPLY" });
  } catch (err) {
    if (err instanceof QuotaError) {
      if (err.kind === "rate_limit") return { rescheduleInMs: 60_000 };
      return skip(commentId, err.kind);
    }
    if (err instanceof AiError && err.isTransient) throw err;
    throw new PermanentJobError(err instanceof Error ? err.message : String(err));
  }
  if (generated.skip) return skip(commentId, "AI chose not to reply");

  const sent = await sendReply({ commentId, text: generated.text, source: "AUTO", once: true });
  if (sent.ok) {
    console.info(`[auto-reply] ${commentId}: replied`);
    return;
  }
  if (sent.transient) throw new Error(sent.error);
  throw new PermanentJobError(sent.error);
};
