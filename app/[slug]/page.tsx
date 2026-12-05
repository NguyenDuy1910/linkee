import { EyeSlash, Pencil } from "@gravity-ui/icons";
import { buttonVariants, Chip } from "@heroui/react";
import type { Metadata, Viewport } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BioPage } from "@/components/bio/bio-page";
import { UnavailablePage, UnclaimedPage } from "@/components/public/page-states";
import { ShareButton } from "@/components/public/share-button";
import { ViewBeacon } from "@/components/public/view-beacon";
import { resolveTheme } from "@/lib/bio";
import { checkUsername } from "@/lib/data/accounts";
import { getPublicPage } from "@/lib/data/pages";
import { getCurrentUser } from "@/lib/data/session";

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

/** What linkee.bio/<slug> shows to the current viewer. */
const resolve = cache(async (rawSlug: string) => {
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();
  const r = await getPublicPage(slug);
  if (r.status === "unclaimed") return (await checkUsername(slug)).available ? ({ kind: "unclaimed", slug } as const) : ({ kind: "unavailable" } as const);
  if (r.status === "locked") notFound();
  const viewer = await getCurrentUser();
  const own = viewer?.id === r.userId;
  if (r.status === "hidden" && !own) return { kind: "unavailable", hidden: true } as const;
  return { kind: "page", page: r.page, username: r.username, own, hidden: r.status === "hidden" } as const;
});

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const r = await resolve((await params).slug);
  if (r.kind === "unclaimed") return { title: { absolute: `linkee.bio/${r.slug} isn't taken yet | Linkee` }, robots: { index: false } };
  if (r.kind !== "page") return { title: { absolute: "This page isn't available | Linkee" }, robots: { index: false } };
  const url = `${appUrl()}/${r.username}`;
  const name = r.page.displayName || r.username;
  const description = r.page.bio.trim() || `${name} on Linkee`;
  return {
    title: { absolute: `${name} | Linkee` },
    description,
    alternates: { canonical: url },
    robots: r.hidden ? { index: false } : undefined,
    openGraph: { type: "profile", title: name, description, url },
    twitter: { card: "summary", title: name, description },
  };
}

export async function generateViewport({ params }: PageProps<"/[slug]">): Promise<Viewport> {
  const r = await resolve((await params).slug);
  return r.kind === "page" ? { themeColor: resolveTheme(r.page.theme).baseColor } : {};
}

export default async function PublicPage({ params }: PageProps<"/[slug]">) {
  const r = await resolve((await params).slug);
  if (r.kind === "unclaimed") return <UnclaimedPage username={r.slug} />;
  if (r.kind === "unavailable") return <UnavailablePage hidden={r.hidden} />;
  // Views are counted by the beacon (after the page is shown), not while rendering.

  return (
    <div className="lk-public">
      <main id="main">
        <BioPage
          page={r.page}
          mode="public"
          share={<ShareButton url={`${appUrl()}/${r.username}`} />}
          badgeHref={`/signup?ref=${encodeURIComponent(r.username)}`}
          linkHref={(link) => `/go/${link.id}`}
        />
      </main>
      {r.own || r.hidden ? null : <ViewBeacon username={r.username} />}
      {r.own ? (
        <div className="lk-public__owner">
          {r.hidden ? (
            <Chip color="warning" variant="soft">
              <EyeSlash aria-hidden />
              <Chip.Label>Hidden — only you can see this</Chip.Label>
            </Chip>
          ) : null}
          <NextLink href="/dashboard/my-page" className={buttonVariants({ variant: "tertiary", size: "sm" })}>
            <Pencil aria-hidden />
            Edit page
          </NextLink>
        </div>
      ) : null}
    </div>
  );
}
