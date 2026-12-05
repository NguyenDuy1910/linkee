import { ArrowRight, Plus } from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/react";
import type { Metadata } from "next";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { BioPage } from "@/components/bio/bio-page";
import { PageCard } from "@/components/bio/page-card";
import { DEMOS } from "@/components/marketing/demos";
import { ExampleStage } from "@/components/marketing/example-stage";
import { INSTAGRAM_URL, MktPage } from "@/components/marketing/mkt-chrome";
import { getCurrentUser } from "@/lib/data/session";

export const metadata: Metadata = {
  title: { absolute: "Linkee.bio — one link. All of you." },
  description: "Your link-in-bio page, your Instagram comments and your posts in one place. Free to start.",
  alternates: { canonical: "/" },
};

const FAQ: [string, string, ReactNode][] = [
  [
    "get",
    "How do I get my page?",
    <>
      <NextLink href="/signup">Sign up</NextLink> with Google, Instagram or your email, pick a username and a template, and your page is live. Or message us on{" "}
      <a href={INSTAGRAM_URL} target="_blank" rel="noopener">
        Instagram
      </a>{" "}
      and we&apos;ll help you set it up.
    </>,
  ],
  [
    "who",
    "Who is Linkee.bio for?",
    "Creators and small businesses who sell, book or share from Instagram. Your page, Comments and Analytics are free. Pro ($12/month) adds AI drafts, Automations and New post.",
  ],
  ["edit", "Can I change my page after it's published?", "Anytime. Tap anything on My Page to change it, then press Publish — your link never changes."],
];

export default async function LandingPage() {
  const signedIn = Boolean(await getCurrentUser());
  return (
    <MktPage signedIn={signedIn}>
      <main id="main" className="lk-mkt">
        <section className="lk-hero">
          <div className="lk-hero__copy">
            <h1 className="lk-hero__title">
              One link.
              <br />
              All of you.
            </h1>
            <NextLink href={signedIn ? "/dashboard/my-page" : "/signup"} className={buttonVariants({ variant: "primary", size: "lg", className: "lk-hero__cta" })}>
              Go to your page
              <ArrowRight aria-hidden />
            </NextLink>
          </div>
          <ExampleStage
            slugs={DEMOS.map((d) => d.slug)}
            pages={DEMOS.map((d) => (
              <PageCard key={d.slug} size="sm">
                <BioPage page={d.page} mode="preview" badgeHref={`/signup?ref=${encodeURIComponent(d.slug)}`} />
              </PageCard>
            ))}
          />
        </section>
        <section className="lk-faq" aria-labelledby="faq-title">
          <h2 className="lk-faq__title" id="faq-title">
            Questions, answered.
          </h2>
          {FAQ.map(([id, q, a], i) => (
            <details key={id} className="lk-faq__item" open={i === 0}>
              <summary>
                {q}
                <span className="lk-faq__icon" aria-hidden="true">
                  <Plus />
                </span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
    </MktPage>
  );
}
