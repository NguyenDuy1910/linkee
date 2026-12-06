import type { Convo, Post } from "@/lib/data/types";
import type { ConvoView, PostView } from "./types";

/** Time labels for Comments, formatted where the page renders (server) so they never mismatch on hydration. */

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

const time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const date = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** "Just now" · "Today, 8:05 AM" · "Yesterday, 9:12 AM" · "Nov 1, 7:30 AM" */
export function postWhen(iso: string, now: number): string {
  const t = new Date(iso);
  if (now - t.getTime() < MIN) return "Just now";
  const days = Math.round((startOfDay(now) - startOfDay(t.getTime())) / DAY);
  if (days === 0) return `Today, ${time(t)}`;
  if (days === 1) return `Yesterday, ${time(t)}`;
  return `${date(t)}, ${time(t)}`;
}

/** Instagram-style age: "now" · "5m" · "3h" · "2d" · "1w" (weeks from then on, as Instagram does). */
export function eventAge(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  const diff = Math.max(0, now - t);
  if (diff < MIN) return "now";
  if (diff < 60 * MIN) return `${Math.floor(diff / MIN)}m`;
  if (diff < DAY) return `${Math.floor(diff / (60 * MIN))}h`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d`;
  return `${Math.floor(diff / (7 * DAY))}w`;
}

/** The exact time, for tooltips: "Dec 4, 2026, 8:05 AM". */
export const exactTime = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** Posts and comment threads with their time labels, as of now. */
export function withTimeLabels(posts: Post[], convos: Convo[]): { posts: PostView[]; convos: ConvoView[] } {
  const now = Date.now();
  return {
    posts: posts.map((p) => ({ ...p, when: postWhen(p.createdAt, now), age: eventAge(p.createdAt, now) })),
    convos: convos.map((c) => ({ ...c, events: c.events.map((e) => ({ ...e, age: eventAge(e.at, now), exact: exactTime(e.at) })) })),
  };
}
