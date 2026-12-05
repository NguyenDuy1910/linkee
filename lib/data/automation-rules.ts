/**
 * Pure Comment to DM rules shared by `lib/data/automations.ts` (server) and the automation editor
 * (client). No database access here.
 */

export const AUTOMATION_NAME_MAX = 40;
export const AUTOMATION_LINK_TITLE_MAX = 30;
export const AUTOMATION_MAX_REPLIES = 5;
/** Instagram private replies allow 1,000 characters. */
export const DM_MAX = 1000;
export const ABOUT_YOU_MAX = 500;

const WORD = "[\\p{L}\\p{N}_]";
const ONE_WORD = new RegExp(`^${WORD}+$`, "u");
const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole word, any case: PRICE matches "price?" and "Price!" but not "priceless". */
export function hasKeyword(text: string, keyword: string): boolean {
  if (!keyword) return false;
  return new RegExp(`(?<!${WORD})${escapeRe(keyword)}(?!${WORD})`, "iu").test(String(text ?? "").normalize("NFKC"));
}

/** Typed keyword → stored form (upper-case, no leading #), or an error message. */
export function normalizeKeyword(input: string): { keyword: string } | { error: string } | null {
  const v = input.trim().replace(/^#/, "").toUpperCase();
  if (!v) return null;
  if (!ONE_WORD.test(v)) return { error: "One word per keyword, letters and numbers only" };
  return { keyword: v };
}

/** The fields of an automation that decide whether it answers a comment. */
export interface AutomationScope {
  id: string;
  on: boolean;
  keywords: string[];
  anyPost: boolean;
  postIds: string[];
  createdAt: Date;
}

/**
 * The automation that answers a comment: on, post in scope, a keyword as a whole word, and created
 * before the comment (automations answer new comments, never history pulled in by a sync). Oldest wins.
 */
export function pickAutomation<T extends AutomationScope>(automations: T[], comment: { postId: string; text: string; at: Date }): T | null {
  return (
    [...automations]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .find(
        (a) =>
          a.on &&
          a.createdAt <= comment.at &&
          (a.anyPost || a.postIds.includes(comment.postId)) &&
          a.keywords.some((k) => hasKeyword(comment.text, k)),
      ) ?? null
  );
}

/** The DM text Instagram receives: the message, then the link (title and tracked URL) on its own line. */
export function dmWithLink(dm: string, link: { title: string; url: string } | null): string {
  return link ? `${dm.trim()}\n\n${link.title}: ${link.url}` : dm.trim();
}

export const KEYWORD_HINT = "Any case, whole word: PRICE also matches “price?” but not “priceless”.";
export const RULES_NOTE = "One DM per comment, sent within 7 days of the comment. Needs Instagram connected.";
export const WINS_NOTE = "When a comment matches an automation keyword, the automation answers it, not Auto-reply.";

export const TONES = [
  { id: "FRIENDLY", label: "Friendly", description: "Warm and approachable, like talking to a regular." },
  { id: "PROFESSIONAL", label: "Professional", description: "Polished and courteous. Good for brands and services." },
  { id: "PLAYFUL", label: "Playful", description: "Light and fun, with the occasional emoji." },
] as const;

export const LANGUAGES: ReadonlyArray<readonly [string, string]> = [
  ["auto", "Match the commenter's language"], ["en", "English"], ["es", "Spanish"], ["pt-BR", "Portuguese (Brazil)"],
  ["fr", "French"], ["de", "German"], ["it", "Italian"], ["nl", "Dutch"], ["vi", "Vietnamese"], ["id", "Indonesian"],
  ["ja", "Japanese"], ["ko", "Korean"], ["zh-Hans", "Chinese (Simplified)"], ["hi", "Hindi"],
];
