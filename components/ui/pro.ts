import type { Entitlements } from "@/lib/plans";

/** Everything Pro adds (the upgrade dialog's list), with the live Pro limits. Plain module: usable from server and client code. */
export function proFeatures(pro: Pick<Entitlements, "aiSuggestionsPerDay" | "autoRepliesPerDay" | "maxSocialAccounts">): string[] {
  return [
    `${pro.aiSuggestionsPerDay} AI drafts a day`,
    "Post all",
    `Auto-reply (${pro.autoRepliesPerDay} a day)`,
    "Automations (Comment to DM)",
    "New post to Instagram and Facebook",
    `Up to ${pro.maxSocialAccounts} connections`,
  ];
}

export const CONTACT_EMAIL = "hello@linkee.bio";
