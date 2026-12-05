import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  BIO_MAX,
  DEFAULT_THEME,
  DISPLAY_NAME_MAX,
  LINK_TITLE_MAX,
  MAX_LINKS,
  isSafeLinkUrl,
  parseStoredSocialLinks,
  parseStoredTheme,
  socialLinksSchema,
  themeSchema,
  URL_MAX,
} from "@/lib/bio";
import { db } from "@/lib/db";
import { Prisma, type BioLink, type BioPage } from "@/lib/generated/prisma/client";
import { fail, iso, ok } from "@/lib/data/access";
import type { Page, PageContent, Result } from "@/lib/data/types";

/**
 * My Page: every edit lands in the draft (`saveDraft`, debounced by the editor); Publish copies the
 * draft to the live page (BioPage fields + BioLink rows), Discard drops it. Visitors only see live.
 */

const MEDIA_PREFIX = "/media/";
const MEDIA_URL = /^\/media\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)*$/;
/** Client-made link ids (the editor's optimistic ids) we keep, so ids stay stable across saves. */
const SAFE_LINK_ID = /^[A-Za-z0-9_-]{1,40}$/;

const contentSchema = z.object({
  displayName: z.string().max(DISPLAY_NAME_MAX, `Keep your name under ${DISPLAY_NAME_MAX} characters`),
  bio: z.string().max(BIO_MAX, `Keep your bio under ${BIO_MAX} characters`),
  /** An uploaded photo (`/media/<key>`) or an https image (e.g. the Instagram profile photo). */
  avatarUrl: z
    .string()
    .max(URL_MAX)
    .refine((v) => (MEDIA_URL.test(v) && !v.includes("..")) || /^https:\/\/\S+$/i.test(v), "Use an uploaded photo")
    .nullable(),
  theme: themeSchema,
  socials: socialLinksSchema,
  links: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().max(LINK_TITLE_MAX, `Keep titles under ${LINK_TITLE_MAX} characters`),
        url: z.string().max(URL_MAX).refine(isSafeLinkUrl, "Enter a valid web address"),
        visible: z.boolean(),
      }),
    )
    .max(MAX_LINKS, `You've reached ${MAX_LINKS} links`),
});

/** Key-order independent JSON (Postgres jsonb reorders object keys). */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
}
const sameContent = (a: PageContent, b: PageContent) => canonical(a) === canonical(b);

type PageWithLinks = BioPage & { links: BioLink[] };

function liveContent(page: PageWithLinks): PageContent {
  return {
    displayName: page.displayName,
    bio: page.bio,
    avatarUrl: page.avatarUrl,
    theme: parseStoredTheme(page.theme),
    socials: parseStoredSocialLinks(page.socialLinks),
    links: [...page.links].sort((a, b) => a.position - b.position).map((l) => ({ id: l.id, title: l.title, url: l.url, visible: l.isActive })),
  };
}

/** The stored draft, or null when there is none / it no longer validates. */
function storedDraft(value: unknown): PageContent | null {
  if (value == null) return null;
  const parsed = contentSchema.safeParse(value);
  return parsed.success ? (parsed.data as PageContent) : null;
}

const withLinks = { links: { orderBy: { position: "asc" } } } as const;

function toPage(page: PageWithLinks): Page {
  const live = liveContent(page);
  const draft = storedDraft(page.draft);
  return {
    userId: page.userId,
    username: page.slug,
    isPublic: page.isPublic,
    live,
    draft: draft && !sameContent(draft, live) ? draft : null,
    updatedAt: iso(page.updatedAt),
  };
}

export async function getPage(userId: string): Promise<Page | null> {
  const page = await db.bioPage.findUnique({ where: { userId }, include: withLinks });
  return page ? toPage(page) : null;
}

export type PublicPageResult =
  | { status: "ok" | "hidden"; page: PageContent; username: string; userId: string; isPublic: boolean }
  | { status: "unclaimed" }
  /** The owner's account is locked by an admin: the page 404s. */
  | { status: "locked" };

/** The live page at linkee.bio/<username>. "hidden" (Public page off) still carries the page for its owner. */
export async function getPublicPage(username: string): Promise<PublicPageResult> {
  const slug = username.trim().toLowerCase();
  const page = await db.bioPage.findUnique({ where: { slug }, include: { ...withLinks, user: { select: { lockedAt: true } } } });
  if (!page) return { status: "unclaimed" };
  if (page.user.lockedAt) return { status: "locked" };
  return { status: page.isPublic ? "ok" : "hidden", page: liveContent(page), username: page.slug, userId: page.userId, isPublic: page.isPublic };
}

/**
 * Link ids that can become BioLink ids: the client's id when it's safe, unique in the list and not
 * another page's link; otherwise a fresh server id.
 */
async function assignLinkIds(pageId: string, links: PageContent["links"]): Promise<PageContent["links"]> {
  const candidates = links.map((l) => l.id).filter((id) => SAFE_LINK_ID.test(id));
  const taken = candidates.length
    ? new Set((await db.bioLink.findMany({ where: { id: { in: candidates }, pageId: { not: pageId } }, select: { id: true } })).map((l) => l.id))
    : new Set<string>();
  const seen = new Set<string>();
  return links.map((l) => {
    const id = SAFE_LINK_ID.test(l.id) && !taken.has(l.id) && !seen.has(l.id) ? l.id : randomUUID();
    seen.add(id);
    return { ...l, id };
  });
}

export async function saveDraft(userId: string, content: PageContent): Promise<Result<{ dirty: boolean }>> {
  const page = await db.bioPage.findUnique({ where: { userId }, include: withLinks });
  if (!page) return fail("Page not found");
  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return fail(parsed.error.issues[0]?.message ?? "Couldn't save", fieldErrors);
  }
  const next: PageContent = { ...(parsed.data as PageContent), links: await assignLinkIds(page.id, parsed.data.links) };
  const dirty = !sameContent(next, liveContent(page));
  await db.bioPage.update({
    where: { id: page.id },
    data: dirty
      ? { draft: next as unknown as Prisma.InputJsonValue, draftAt: page.draftAt ?? new Date() }
      : { draft: Prisma.DbNull, draftAt: null },
  });
  return ok({ dirty });
}

export async function publish(userId: string): Promise<Result<{ username: string }>> {
  const page = await db.bioPage.findUnique({ where: { userId }, include: withLinks });
  if (!page) return fail("Page not found");
  const draft = storedDraft(page.draft);
  if (!draft) {
    await db.bioPage.update({ where: { id: page.id }, data: { draft: Prisma.DbNull, draftAt: null } });
    return ok({ username: page.slug });
  }
  const links = await assignLinkIds(page.id, draft.links);
  const avatarKey = draft.avatarUrl?.startsWith(MEDIA_PREFIX) ? draft.avatarUrl.slice(MEDIA_PREFIX.length) : null;
  const avatar = avatarKey ? await db.mediaAsset.findFirst({ where: { storageKey: avatarKey, userId }, select: { id: true } }) : null;

  await db.$transaction(async (tx) => {
    await tx.bioPage.update({
      where: { id: page.id },
      data: {
        displayName: draft.displayName,
        bio: draft.bio,
        avatarUrl: draft.avatarUrl,
        avatarMediaId: avatar?.id ?? null,
        theme: draft.theme as unknown as Prisma.InputJsonValue,
        socialLinks: draft.socials as unknown as Prisma.InputJsonValue,
        draft: Prisma.DbNull,
        draftAt: null,
      },
    });
    await tx.bioLink.deleteMany({ where: { pageId: page.id, id: { notIn: links.map((l) => l.id) } } });
    for (const [position, l] of links.entries()) {
      await tx.bioLink.upsert({
        where: { id: l.id },
        create: { id: l.id, pageId: page.id, title: l.title, url: l.url, position, isActive: l.visible },
        update: { title: l.title, url: l.url, position, isActive: l.visible },
      });
    }
  });
  return ok({ username: page.slug });
}

/** Drops the draft; returns the live content the editor goes back to. */
export async function discard(userId: string): Promise<Result<PageContent>> {
  const page = await db.bioPage.findUnique({ where: { userId }, include: withLinks });
  if (!page) return fail("Page not found");
  await db.bioPage.update({ where: { id: page.id }, data: { draft: Prisma.DbNull, draftAt: null } });
  return ok(liveContent(page));
}

/** Creates the user's page on sign up (accounts call it inside their transaction). */
export async function createPageForUser(
  client: Prisma.TransactionClient | typeof db,
  userId: string,
  username: string,
  displayName: string,
): Promise<void> {
  await client.bioPage.create({
    data: {
      userId,
      slug: username.trim().toLowerCase(),
      displayName,
      theme: DEFAULT_THEME as unknown as Prisma.InputJsonValue,
      socialLinks: [],
    },
  });
}

// ───────────────────────────── Analytics counting ─────────────────────────────

const BOT_UA =
  /bot|crawl|spider|slurp|scrap|facebookexternalhit|meta-externalagent|preview|embedly|whatsapp|telegram|discord|slack|skype|curl|wget|python|httpclient|http-client|okhttp|go-http|java\/|node-fetch|axios|headless|lighthouse|pingdom|uptime|monitor/i;

/** Whether a request is a person opening the page / tapping a link (not a bot, link preview or prefetch). */
export function isCountableVisit(headers: Headers): boolean {
  const purpose = `${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""} ${headers.get("x-purpose") ?? ""} ${headers.get("x-moz") ?? ""}`;
  if (/prefetch|prerender|preview/i.test(purpose)) return false;
  if (headers.has("next-router-prefetch")) return false;
  const ua = headers.get("user-agent") ?? "";
  return ua.length > 0 && !BOT_UA.test(ua);
}

/** A visitor opened linkee.bio/<username>: counts a view for today (UTC) on public pages. */
export async function recordView(username: string): Promise<void> {
  const page = await db.bioPage.findUnique({
    where: { slug: username.trim().toLowerCase() },
    select: { id: true, isPublic: true, user: { select: { lockedAt: true } } },
  });
  if (!page?.isPublic || page.user.lockedAt) return;
  await db.$executeRaw`
    INSERT INTO "PageDayStat" ("pageId", "day", "views", "clicks")
    VALUES (${page.id}, (now() AT TIME ZONE 'UTC')::date, 1, 0)
    ON CONFLICT ("pageId", "day") DO UPDATE SET "views" = "PageDayStat"."views" + 1`;
}

/**
 * A visitor tapped a link: returns where to go (null when it isn't a visible link on a public page)
 * and, when `count` is set, counts the click for today (UTC). The owner's own taps never count
 * (same rule as views).
 */
export async function recordClick(linkId: string, count: boolean, viewerId: string | null): Promise<string | null> {
  const link = await db.bioLink.findFirst({
    where: { id: linkId, isActive: true, page: { isPublic: true, user: { lockedAt: null } } },
    select: { id: true, url: true, pageId: true, page: { select: { userId: true } } },
  });
  if (!link || !isSafeLinkUrl(link.url)) return null;
  if (count && link.page.userId !== viewerId) {
    await db.$transaction([
      db.bioLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 } } }),
      db.$executeRaw`
        INSERT INTO "LinkDayStat" ("linkId", "day", "clicks")
        VALUES (${link.id}, (now() AT TIME ZONE 'UTC')::date, 1)
        ON CONFLICT ("linkId", "day") DO UPDATE SET "clicks" = "LinkDayStat"."clicks" + 1`,
      db.$executeRaw`
        INSERT INTO "PageDayStat" ("pageId", "day", "views", "clicks")
        VALUES (${link.pageId}, (now() AT TIME ZONE 'UTC')::date, 0, 1)
        ON CONFLICT ("pageId", "day") DO UPDATE SET "clicks" = "PageDayStat"."clicks" + 1`,
    ]);
  }
  return link.url;
}
