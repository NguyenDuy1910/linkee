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

const handle = (u: string | null | undefined) => (u ?? "").replace(/^@/, "").toLowerCase();
export const sameUser = (a: string | null | undefined, b: string | null | undefined) => !!handle(a) && handle(a) === handle(b);

/** @handles in a comment, lowercased, without the @. */
export function mentions(text: string): string[] {
  return [...String(text || "").matchAll(/(?:^|[^\w.])@([\w.]{1,30})/g)].map((m) => m[1].replace(/\.+$/, "").toLowerCase());
}

/**
 * Whether a comment in a thread needs the creator. The thread starter's comments always do; a reply
 * by someone else does too, unless it's addressed to other people (it @mentions them, not you) — on
 * Instagram that's a conversation between commenters.
 */
export function needsAnswer(c: { author: string | null; text: string }, starter: string, owner: string | null): boolean {
  if (handle(c.author) === handle(starter)) return true;
  const tagged = mentions(c.text);
  return !tagged.length || (!!owner && tagged.includes(handle(owner)));
}

/**
 * The comment a reply answers: the newest one in the thread that needs the creator (null: none).
 * `targetId` (the creator clicked Reply on it) wins when it's another person's comment in the thread.
 */
export function answerTarget<T extends { id: string; author: string | null; text: string; at: Date }>(
  comments: T[],
  starter: string,
  owner: string | null,
  targetId?: string | null,
): T | null {
  const picked = targetId ? comments.find((c) => c.id === targetId) : undefined;
  if (picked && !(owner && sameUser(picked.author, owner))) return picked;
  let best: T | null = null;
  for (const c of comments) if (needsAnswer(c, starter, owner) && (!best || c.at >= best.at)) best = c;
  return best;
}

/**
 * Replies start with the @mention of the person answered, as the Instagram app does (a public reply
 * goes under the thread's top-level comment). Never adds it twice.
 */
export function withMention(text: string, answerTo: string | null): string {
  const t = text.trim();
  if (!answerTo) return t;
  return mentions(t).includes(handle(answerTo)) ? t : `@${answerTo.replace(/^@/, "")} ${t}`;
}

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

export interface ThreadFacts {
  /** Who started the thread. */
  starter: string;
  comments: { id: string; author: string | null; text: string; at: Date }[];
  messages: DmFacts["messages"];
}

/**
 * Who a reply in this thread answers and how a DM to them could go. The DM goes to the author of
 * the comment being answered: their comments in the thread can get a Private Reply; follow-up DMs
 * (the 24-hour window) only exist with the thread starter, whose messages the thread holds.
 */
export function threadAnswer(
  t: ThreadFacts,
  owner: string | null,
  now: Date = new Date(),
  targetId?: string | null,
): { answerTo: string | null; commentId: string | null; dm: DmRoute } {
  const target = answerTarget(t.comments, t.starter, owner, targetId);
  const person = target?.author ?? t.starter;
  const theirs = t.comments.filter((c) => sameUser(c.author, person));
  const ids = new Set(theirs.map((c) => c.id));
  const starter = sameUser(person, t.starter);
  const messages = t.messages.filter((m) => starter || (m.direction === "OUT" && !!m.replyToCommentId && ids.has(m.replyToCommentId)));
  return {
    answerTo: target ? (target.author ?? t.starter) : null,
    commentId: target?.id ?? null,
    dm: dmRoute({ comments: theirs.map((c) => ({ id: c.id, at: c.at })), messages }, now),
  };
}
