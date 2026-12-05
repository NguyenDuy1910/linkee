import type { ReactNode } from "react";
import { CONTACT, MktPage } from "@/components/marketing/mkt-chrome";
import { getCurrentUser } from "@/lib/data/session";

/** Terms, Privacy, Delete your data: short, plain pages linked from the footer. */
export const LEGAL: Record<"terms" | "privacy" | "data-deletion", { title: string; parts: [string, ReactNode][] }> = {
  terms: {
    title: "Terms",
    parts: [
      ["Your page", "You own what you put on your page. Don't use Linkee for anything illegal, deceptive or harmful; we may remove pages that do."],
      ["Your connections", "When you connect Instagram or Facebook, Linkee acts only on what you ask: reading comments on your posts, posting the replies and DMs you send, running the automations you turn on and publishing the posts you create."],
      ["Plans", "Free stays free. Pro is billed monthly and you can cancel anytime; it runs until the end of the period you paid for."],
      ["Referrals", "You earn 20% of every payment from people you refer, for up to 24 months. Free sign-ups earn nothing."],
    ],
  },
  privacy: {
    title: "Privacy",
    parts: [
      ["What we collect", "Your name, email and page content. If you sign up with Google: your name and email. If you sign up with or connect Instagram: your @handle, profile photo and bio, your recent posts and the comments on them. If you connect Facebook: the Pages you choose and their posts."],
      ["How we use it", "To show your page, count Views and Clicks for Analytics, and let you read and answer comments. AI drafts are written from the comment and your post — nothing is posted without you, unless you turn on Auto-reply or an automation."],
      ["What we don't do", "We don't sell your data or show ads. Tokens for your connections are encrypted."],
    ],
  },
  "data-deletion": {
    title: "Delete your data",
    parts: [
      ["Connections", "Settings → Connections → Disconnect removes that account's posts and comments from Linkee right away and revokes our access."],
      [
        "Your whole account",
        <>
          Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> from your account email. We delete your page, links, comments and connections within 30 days and confirm by email.
        </>,
      ],
      ["From Instagram or Facebook", "Removing Linkee under Settings → Apps and websites on Instagram or Facebook sends us a deletion request; we handle it the same way."],
    ],
  },
};

export async function LegalPage({ doc }: { doc: keyof typeof LEGAL }) {
  const { title, parts } = LEGAL[doc];
  const signedIn = Boolean(await getCurrentUser());
  return (
    <MktPage signedIn={signedIn}>
      <main id="main" className="lk-mkt lk-legal">
        <h1 className="lk-legal__title">{title}</h1>
        {parts.map(([h, p]) => (
          <section key={h}>
            <h2>{h}</h2>
            <p>{p}</p>
          </section>
        ))}
        <p className="lk-muted lk-xs">
          Last updated December 1, 2026 · Questions? <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
        </p>
      </main>
    </MktPage>
  );
}
