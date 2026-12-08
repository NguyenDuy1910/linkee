import "server-only";
import { db } from "@/lib/db";
import type { AnalyticsRange, AnalyticsSummary, DayStat, LinkStat } from "@/lib/data/types";

const DAY_MS = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Today's UTC calendar day at 00:00Z (the stat tables store UTC dates). */
function utcToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Views and clicks per UTC day for the range (ending today), plus the period of the same length before it. */
export async function getAnalytics(userId: string, range: AnalyticsRange): Promise<AnalyticsSummary> {
  const today = utcToday();
  const start = new Date(today.getTime() - (range - 1) * DAY_MS);
  const prevStart = new Date(start.getTime() - range * DAY_MS);

  const page = await db.bioPage.findUnique({
    where: { userId },
    select: {
      id: true,
      links: { orderBy: { position: "asc" }, select: { id: true, title: true, url: true, isActive: true } },
      services: { orderBy: { position: "asc" }, select: { id: true, title: true, isActive: true } },
      offers: { orderBy: { position: "asc" }, select: { id: true, title: true, isActive: true } },
    },
  });

  const [rows, linkClicks, serviceClicks, offerClicks] = page
    ? await Promise.all([
        db.pageDayStat.findMany({ where: { pageId: page.id, day: { gte: prevStart, lte: today } }, select: { day: true, views: true, clicks: true } }),
        db.linkDayStat.groupBy({
          by: ["linkId"],
          where: { link: { pageId: page.id }, day: { gte: start, lte: today } },
          _sum: { clicks: true },
        }),
        db.serviceDayStat.groupBy({
          by: ["serviceId"],
          where: { service: { pageId: page.id }, day: { gte: start, lte: today } },
          _sum: { clicks: true },
        }),
        db.offerDayStat.groupBy({
          by: ["offerId"],
          where: { offer: { pageId: page.id }, day: { gte: start, lte: today } },
          _sum: { clicks: true },
        }),
      ])
    : [[], [], [], []];

  const byDay = new Map(rows.map((r) => [dayKey(r.day), r]));
  const days: DayStat[] = [];
  const previous = { views: 0, clicks: 0 };
  for (let t = prevStart.getTime(); t <= today.getTime(); t += DAY_MS) {
    const date = dayKey(new Date(t));
    const row = byDay.get(date);
    if (t < start.getTime()) {
      previous.views += row?.views ?? 0;
      previous.clicks += row?.clicks ?? 0;
    } else days.push({ date, views: row?.views ?? 0, clicks: row?.clicks ?? 0 });
  }
  const totals = { views: days.reduce((n, d) => n + d.views, 0), clicks: days.reduce((n, d) => n + d.clicks, 0) };

  const clicksByLink = new Map(linkClicks.map((l) => [l.linkId, l._sum.clicks ?? 0]));
  const clicksByService = new Map(serviceClicks.map((s) => [s.serviceId, s._sum.clicks ?? 0]));
  const clicksByOffer = new Map(offerClicks.map((o) => [o.offerId, o._sum.clicks ?? 0]));
  // Links, services and offers together; services and offers are labelled as such.
  const topLinks: LinkStat[] = [
    ...(page?.links ?? []).map((l) => ({ linkId: l.id, kind: "link" as const, title: l.title || l.url, visible: l.isActive, clicks: clicksByLink.get(l.id) ?? 0 })),
    ...(page?.services ?? []).map((s) => ({ linkId: s.id, kind: "service" as const, title: s.title, visible: s.isActive, clicks: clicksByService.get(s.id) ?? 0 })),
    ...(page?.offers ?? []).map((o) => ({ linkId: o.id, kind: "offer" as const, title: o.title, visible: o.isActive, clicks: clicksByOffer.get(o.id) ?? 0 })),
  ].sort((a, b) => b.clicks - a.clicks);

  return { range, days, totals, previous, topLinks };
}

/** True once the page has ever been viewed (otherwise Analytics shows the "No views yet" empty state). */
export async function hasAnyViews(userId: string): Promise<boolean> {
  const stat = await db.pageDayStat.findFirst({ where: { page: { userId }, views: { gt: 0 } }, select: { day: true } });
  return stat !== null;
}
