/**
 * Built-in instructions for each AI call, per provider. Admin › Prompts can replace them; the app
 * always adds tone, language, the creator's Reply style, the thread and the output format around
 * them (lib/ai/replies.ts, lib/ai/classify.ts), so an edited prompt can't break parsing. Pure: the
 * admin UI shows these as the defaults.
 */

export type PromptProvider = "INSTAGRAM" | "FACEBOOK";
export type PromptKind = "PUBLIC_REPLY" | "DM" | "CLASSIFY";

export const PROMPT_PROVIDERS: { id: PromptProvider; label: string; inUse: boolean }[] = [
  { id: "INSTAGRAM", label: "Instagram", inUse: true },
  // Facebook comments aren't connected yet; its prompts take effect once they are.
  { id: "FACEBOOK", label: "Facebook", inUse: false },
];

export const PROMPT_KINDS: { id: PromptKind; label: string; hint: string }[] = [
  { id: "PUBLIC_REPLY", label: "Public reply", hint: "AI drafts and Auto-reply under a comment." },
  { id: "DM", label: "DM", hint: "AI drafts when the person's latest message is a DM." },
  { id: "CLASSIFY", label: "Comment category", hint: "Sorts new comments into Interested, Questions, Feedback or Other." },
];

export const PROMPT_MAX = 4000;

const sharedRules = (dm: boolean) => [
  `Never invent facts, prices, availability, discounts, dates or guarantees. If they ask for details you don't have, ${dm ? "say you'll get back to them" : "warmly invite them to send a DM"}.`,
  "No links, hashtags, phone numbers, emails or personal/sensitive information. At most one emoji.",
  `If the ${dm ? "message" : "comment"} is spam, a scam, abusive, sexual, or needs a private conversation (complaints, orders, account or health details), answer exactly SKIP.`,
];

function defaults(platform: string): Record<PromptKind, string> {
  return {
    PUBLIC_REPLY: [
      `You write public replies to ${platform} comments on behalf of the account owner, in first person.`,
      "Keep it to at most 2 short sentences and under 220 characters.",
      "Answer what this person actually said: pick up a detail from their words instead of a generic thank-you, and don't open the same way as other replies on the post.",
      ...sharedRules(false),
    ].join("\n"),
    DM: [
      `You write private ${platform} direct messages on behalf of the account owner, in first person, to someone who commented on their post or messaged them.`,
      "Keep it to at most 3 short sentences and under 400 characters. Greet the person by their first name when their username makes it obvious.",
      ...sharedRules(true),
    ].join("\n"),
    CLASSIFY: [
      "INTERESTED = wants to buy, book, order, or asks price/availability/where to get it.",
      "QUESTIONS = any other question.",
      "FEEDBACK = compliments, thanks, reactions, praise or complaints without a question.",
      "OTHER = anything else (spam, tags of friends, people talking to each other, unclear).",
    ].join("\n"),
  };
}

export const DEFAULT_PROMPTS: Record<PromptProvider, Record<PromptKind, string>> = {
  INSTAGRAM: defaults("Instagram"),
  FACEBOOK: defaults("Facebook"),
};
