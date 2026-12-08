import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  BIO_MAX,
  NEW_PAGE_THEME,
  DISPLAY_NAME_MAX,
  LINK_TITLE_MAX,
  MAX_LINKS,
  highlightsSchema,
  isSafeLinkUrl,
  isStoredImageUrl,
  offersSchema,
  parseStoredHighlights,
  parseStoredSocialLinks,
  parseStoredTheme,
  shownHighlights,
  servicesSchema,
  shownOffers,
  shownServices,
  socialLinksSchema,
  themeSchema,
  utcDay,
  URL_MAX,
} from "@/lib/bio";
import { db } from "@/lib/db";
import { Prisma, type BioLink, type BioOffer, type BioPage, type BioService } from "@/lib/generated/prisma/client";
import { fail, iso, ok } from "@/lib/data/access";
import type { Page, PageContent, Result } from "@/lib/data/types";

/**
 * My Page: every edit lands in the draft (`saveDraft`, debounced by the editor); Publish copies the
 * draft to the live page (BioPage fields + BioLink, BioService and BioOffer rows), Discard drops it.
 * Visitors only see live, and only the services/offers that are shown (offers: not past their end day).
 */

const MEDIA_PREFIX = "/media/";
/** Client-made link/offer ids (the editor's optimistic ids) we keep, so ids stay stable across saves. */
const SAFE_LINK_ID = /^[A-Za-z0-9_-]{1,40}$/;

const contentSchema = z.object({
  displayName: z.string().max(DISPLAY_NAME_MAX, `Keep your name under ${DISPLAY_NAME_MAX} characters`),
  bio: z.string().max(BIO_MAX, `Keep your bio under ${BIO_MAX} characters`),
  /** An uploaded photo (`/media/<key>`) or an https image (e.g. the Instagram profile photo). */
  avatarUrl: z
    .string()
    .max(URL_MAX)
    .refine(isStoredImageUrl, "Use an uploaded photo")
    .nullable(),
  theme: themeSchema,
  socials: socialLinksSchema,
  /** Drafts saved before highlights, services and offers existed lack them. */
  highlights: highlightsSchema.default([]),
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
  services: servicesSchema.default([]),
  offers: offersSchema.default([]),
});

/** Key-order independent JSON (Postgres jsonb reorders object keys). */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
}
const sameContent = (a: PageContent, b: PageContent) => canonical(a) === canonical(b);

type PageWithLinks = BioPage & { links: BioLink[]; services: BioService[]; offers: BioOffer[] };

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const dateOf = (day: string | null) => (day ? new Date(`${day}T00:00:00Z`) : null);

function liveContent(page: PageWithLinks): PageContent {
  return {
    displayName: page.displayName,
    bio: page.bio,
    avatarUrl: page.avatarUrl,
    theme: parseStoredTheme(page.theme),
    socials: parseStoredSocialLinks(page.socialLinks),
    highlights: parseStoredHighlights(page.highlights),
    links: [...page.links].sort((a, b) => a.position - b.position).map((l) => ({ id: l.id, title: l.title, url: l.url, visible: l.isActive })),
    services: [...page.services]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ id: s.id, title: s.title, price: s.price, description: s.description, url: s.url, imageUrl: s.imageUrl, visible: s.isActive })),
    offers: [...page.offers]
      .sort((a, b) => a.position - b.position)
      .map((o) => ({ id: o.id, title: o.title, description: o.description, code: o.code, url: o.url, imageUrl: o.imageUrl, expiresAt: dayOf(o.expiresAt), visible: o.isActive })),
  };
}

/** The stored draft, or null when there is none / it no longer validates. */
function storedDraft(value: unknown): PageContent | null {
  if (value == null) return null;
  const parsed = contentSchema.safeParse(value);
  return parsed.success ? (parsed.data as PageContent) : null;
}

const withLinks = {
  links: { orderBy: { position: "asc" } },
  services: { orderBy: { position: "asc" } },
  offers: { orderBy: { position: "asc" } },
} as const;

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
  const live = liveContent(page);
  return {
    status: page.isPublic ? "ok" : "hidden",
    page: { ...live, services: shownServices(live.services), offers: shownOffers(live.offers) },
    username: page.slug,
    userId: page.userId,
    isPublic: page.isPublic,
  };
}

/**
 * Ids that can become BioLink / BioService / BioOffer ids: the client's id when it's safe, unique in the list and
 * not another page's row; otherwise a fresh server id.
 */
async function assignIds<T extends { id: string }>(items: T[], takenElsewhere: (ids: string[]) => Promise<{ id: string }[]>): Promise<T[]> {
  const candidates = items.map((l) => l.id).filter((id) => SAFE_LINK_ID.test(id));
  const taken = candidates.length ? new Set((await takenElsewhere(candidates)).map((l) => l.id)) : new Set<string>();
  const seen = new Set<string>();
  return items.map((l) => {
    const id = SAFE_LINK_ID.test(l.id) && !taken.has(l.id) && !seen.has(l.id) ? l.id : randomUUID();
    seen.add(id);
    return { ...l, id };
  });
}
const assignLinkIds = (pageId: string, links: PageContent["links"]) =>
  assignIds(links, (ids) => db.bioLink.findMany({ where: { id: { in: ids }, pageId: { not: pageId } }, select: { id: true } }));
const assignOfferIds = (pageId: string, offers: PageContent["offers"]) =>
  assignIds(offers, (ids) => db.bioOffer.findMany({ where: { id: { in: ids }, pageId: { not: pageId } }, select: { id: true } }));
const assignServiceIds = (pageId: string, services: PageContent["services"]) =>
  assignIds(services, (ids) => db.bioService.findMany({ where: { id: { in: ids }, pageId: { not: pageId } }, select: { id: true } }));

export async function saveDraft(userId: string, content: PageContent): Promise<Result<{ dirty: boolean }>> {
  const page = await db.bioPage.findUnique({ where: { userId }, include: withLinks });
  if (!page) return fail("Page not found");
  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return fail(parsed.error.issues[0]?.message ?? "Couldn't save", fieldErrors);
  }
  const next: PageContent = {
    ...parsed.data,
    highlights: shownHighlights(parsed.data.highlights),
    links: await assignLinkIds(page.id, parsed.data.links),
    services: await assignServiceIds(page.id, parsed.data.services),
    offers: await assignOfferIds(page.id, parsed.data.offers),
  };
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
  const services = await assignServiceIds(page.id, draft.services);
  const offers = await assignOfferIds(page.id, draft.offers);
  const mediaKey = (url: string | null) => (url?.startsWith(MEDIA_PREFIX) ? url.slice(MEDIA_PREFIX.length) : null);
  const keys = [draft.avatarUrl, ...services.map((s) => s.imageUrl), ...offers.map((o) => o.imageUrl)].map(mediaKey).filter((k): k is string => k !== null);
  // Uploads behind the photo, service and offer images, so media cleanup keeps them.
  const mediaIds = new Map(
    keys.length ? (await db.mediaAsset.findMany({ where: { storageKey: { in: keys }, userId }, select: { id: true, storageKey: true } })).map((m) => [m.storageKey, m.id]) : [],
  );
  const mediaIdOf = (url: string | null) => mediaIds.get(mediaKey(url) ?? "") ?? null;

  await db.$transaction(async (tx) => {
    await tx.bioPage.update({
      where: { id: page.id },
      data: {
        displayName: draft.displayName,
        bio: draft.bio,
        avatarUrl: draft.avatarUrl,
        avatarMediaId: mediaIdOf(draft.avatarUrl),
        theme: draft.theme as unknown as Prisma.InputJsonValue,
        socialLinks: draft.socials as unknown as Prisma.InputJsonValue,
        highlights: shownHighlights(draft.highlights) as unknown as Prisma.InputJsonValue,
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
    await tx.bioOffer.deleteMany({ where: { pageId: page.id, id: { notIn: offers.map((o) => o.id) } } });
    for (const [position, o] of offers.entries()) {
      const data = {
        title: o.title,
        description: o.description,
        code: o.code,
        url: o.url,
        imageUrl: o.imageUrl,
        imageMediaId: mediaIdOf(o.imageUrl),
        expiresAt: dateOf(o.expiresAt),
        position,
        isActive: o.visible,
      };
      await tx.bioOffer.upsert({ where: { id: o.id }, create: { id: o.id, pageId: page.id, ...data }, update: data });
    }
    await tx.bioService.deleteMany({ where: { pageId: page.id, id: { notIn: services.map((s) => s.id) } } });
    for (const [position, s] of services.entries()) {
      const data = {
        title: s.title,
        price: s.price,
        description: s.description,
        url: s.url,
        imageUrl: s.imageUrl,
        imageMediaId: mediaIdOf(s.imageUrl),
        position,
        isActive: s.visible,
      };
      await tx.bioService.upsert({ where: { id: s.id }, create: { id: s.id, pageId: page.id, ...data }, update: data });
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
      theme: NEW_PAGE_THEME as unknown as Prisma.InputJsonValue,
      socialLinks: [],
      highlights: [],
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

/**
 * A visitor tapped "Get offer": returns where to go (null unless it's a shown, unexpired offer with a
 * link on a public page) and, when `count` is set, counts the click for the offer and the page today
 * (UTC). The owner's own taps never count.
 */
export async function recordOfferClick(offerId: string, count: boolean, viewerId: string | null): Promise<string | null> {
  const offer = await db.bioOffer.findFirst({
    where: {
      id: offerId,
      isActive: true,
      OR: [{ expiresAt: null }, { expiresAt: { gte: dateOf(utcDay())! } }],
      page: { isPublic: true, user: { lockedAt: null } },
    },
    select: { id: true, url: true, pageId: true, page: { select: { userId: true } } },
  });
  if (!offer || !isSafeLinkUrl(offer.url)) return null;
  if (count && offer.page.userId !== viewerId) {
    await db.$transaction([
      db.bioOffer.update({ where: { id: offer.id }, data: { clicks: { increment: 1 } } }),
      db.$executeRaw`
        INSERT INTO "OfferDayStat" ("offerId", "day", "clicks")
        VALUES (${offer.id}, (now() AT TIME ZONE 'UTC')::date, 1)
        ON CONFLICT ("offerId", "day") DO UPDATE SET "clicks" = "OfferDayStat"."clicks" + 1`,
      db.$executeRaw`
        INSERT INTO "PageDayStat" ("pageId", "day", "views", "clicks")
        VALUES (${offer.pageId}, (now() AT TIME ZONE 'UTC')::date, 0, 1)
        ON CONFLICT ("pageId", "day") DO UPDATE SET "clicks" = "PageDayStat"."clicks" + 1`,
    ]);
  }
  return offer.url;
}

/**
 * A visitor tapped "Book": returns where to go (null unless it's a shown service with a link on a
 * public page) and, when `count` is set, counts the click for the service and the page today (UTC).
 * The owner's own taps never count.
 */
export async function recordServiceClick(serviceId: string, count: boolean, viewerId: string | null): Promise<string | null> {
  const service = await db.bioService.findFirst({
    where: { id: serviceId, isActive: true, page: { isPublic: true, user: { lockedAt: null } } },
    select: { id: true, url: true, pageId: true, page: { select: { userId: true } } },
  });
  if (!service || !isSafeLinkUrl(service.url)) return null;
  if (count && service.page.userId !== viewerId) {
    await db.$transaction([
      db.bioService.update({ where: { id: service.id }, data: { clicks: { increment: 1 } } }),
      db.$executeRaw`
        INSERT INTO "ServiceDayStat" ("serviceId", "day", "clicks")
        VALUES (${service.id}, (now() AT TIME ZONE 'UTC')::date, 1)
        ON CONFLICT ("serviceId", "day") DO UPDATE SET "clicks" = "ServiceDayStat"."clicks" + 1`,
      db.$executeRaw`
        INSERT INTO "PageDayStat" ("pageId", "day", "views", "clicks")
        VALUES (${service.pageId}, (now() AT TIME ZONE 'UTC')::date, 0, 1)
        ON CONFLICT ("pageId", "day") DO UPDATE SET "clicks" = "PageDayStat"."clicks" + 1`,
    ]);
  }
  return service.url;
}
