import type { Metadata } from "next";
import { requireUser } from "@/lib/data/session";
import { getAnalytics, hasAnyViews } from "@/lib/data/analytics";
import { getPage } from "@/lib/data/pages";
import type { AnalyticsRange } from "@/lib/data/types";
import { AnalyticsView } from "@/components/analytics/analytics-view";
import { AnalyticsEmpty } from "@/components/analytics/analytics-empty";

export const metadata: Metadata = { title: "Analytics" };

const RANGES: AnalyticsRange[] = [7, 30, 90];

export default async function AnalyticsPage({ searchParams }: PageProps<"/dashboard/analytics">) {
  const user = await requireUser();
  const { range: raw } = await searchParams;
  const asked = Number(Array.isArray(raw) ? raw[0] : raw);
  const range = RANGES.find((r) => r === asked) ?? 30;
  const [page, any] = await Promise.all([getPage(user.id), hasAnyViews(user.id)]);
  const username = page?.username ?? "";
  if (!any) return <AnalyticsEmpty username={username} />;
  const summary = await getAnalytics(user.id, range);
  return <AnalyticsView summary={summary} />;
}
