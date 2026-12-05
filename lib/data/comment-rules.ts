/**
 * Pure comment rules shared by the data layer (classifying new comments, DM rules) and the
 * Comments UI (category labels). No server imports: the client may import CATEGORIES.
 */
import type { Category, ConvoEvent } from "@/lib/data/types";

/** Intent labels: tabs and chips use the same words. */
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "INTERESTED", label: "Interested" },
  { id: "QUESTIONS", label: "Questions" },
  { id: "FEEDBACK", label: "Feedback" },
  { id: "OTHER", label: "Other" },
];

export const categoryLabel = (id: Category) => CATEGORIES.find((c) => c.id === id)?.label ?? "Other";

/** Instagram private replies allow 1,000 characters; public replies 2,200. */
export const DM_MAX = 1000;
export const REPLY_MAX = 2200;

const norm = (t: string) => String(t || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
// Order matters: buying intent beats "it's a question".
const INTEREST =
  /\b(price|prices|pricing|how much|cost|buy|purchase|order|available|in stock|sold out|where can i (get|buy)|i want (one|it|this))\b/;
const QUESTION_START = /^(what|when|where|why|who|how|do|does|did|is|are|can|could|will|would|should)\b/;
const FEEDBACK = /(love|beautiful|gorgeous|perfect|amazing|stunning|obsessed|great|thank|😍|🤍|❤|✨|🔥)/u;

/** Instant rule-based category for a new comment; the AI classifier (Pro) refines it in the background. */
export function classify(text: string): Category {
  const t = norm(text);
  if (INTEREST.test(t)) return "INTERESTED";
  if (t.includes("?") || QUESTION_START.test(t)) return "QUESTIONS";
  if (FEEDBACK.test(t)) return "FEEDBACK";
  return "OTHER";
}

export const isIncoming = (e: ConvoEvent) => e.type === "COMMENT" || e.type === "DM_IN";

export type ReplyMode = "public" | "dm";

/** Instagram allows one Private Reply per comment, within 7 days of it. */
export const PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60_000;
/** After the person messages the account, DMs are allowed for 24 hours. */
export const MESSAGING_WINDOW_MS = 24 * 60 * 60_000;

export interface DmFacts {
  /** The person's comments in the conversation. */
  comments: { id: string; at: Date }[];
  /** Messages in the conversation (`replyToCommentId` = the comment an OUT Private Reply answered). */
  messages: { direction: "IN" | "OUT"; at: Date; replyToCommentId: string | null }[];
}

export type DmRoute = { kind: "private"; commentId: string } | { kind: "direct" } | null;

/**
 * How a DM to this person can be delivered right now, or null when Instagram doesn't allow one.
 * A newer unanswered comment gets a Private Reply; otherwise a DM within 24 hours of the person's
 * last message; otherwise a Private Reply to the newest comment still inside its 7 days.
 */
export function dmRoute(facts: DmFacts, now: Date = new Date()): DmRoute {
  const answered = new Set(facts.messages.flatMap((m) => (m.direction === "OUT" && m.replyToCommentId ? [m.replyToCommentId] : [])));
  const open = facts.comments
    .filter((c) => !answered.has(c.id) && now.getTime() - c.at.getTime() < PRIVATE_REPLY_WINDOW_MS)
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  const lastIn = facts.messages.filter((m) => m.direction === "IN").sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  const windowOpen = !!lastIn && now.getTime() - lastIn.at.getTime() < MESSAGING_WINDOW_MS;
  if (open && (!windowOpen || open.at > lastIn.at)) return { kind: "private", commentId: open.id };
  if (windowOpen) return { kind: "direct" };
  return null;
}
