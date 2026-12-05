/** Admin formatting helpers (server + client safe, no hooks). */

const UNITS: [limitSec: number, perSec: number, suffix: string][] = [
  [3600, 60, "m"],
  [86_400, 3600, "h"],
  [30 * 86_400, 86_400, "d"],
];

/** "just now", "5m ago", "3h ago", "12d ago", then the date; future times read "in 5m". */
export function formatAgo(iso: string, now = Date.now()): string {
  const diffSec = Math.round((now - new Date(iso).getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return "just now";
  for (const [limit, per, suffix] of UNITS) {
    if (abs < limit) {
      const n = Math.floor(abs / per);
      return diffSec >= 0 ? `${n}${suffix} ago` : `in ${n}${suffix}`;
    }
  }
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Exact time for tooltips: "Dec 5, 2026, 14:03 UTC". */
export function formatExact(iso: string): string {
  return `${new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", hourCycle: "h23", timeZone: "UTC" })} UTC`;
}

/** Relative time with the exact time in `title`. */
export function Ago({ iso, prefix, fallback = "—" }: { iso: string | null; prefix?: string; fallback?: string }) {
  if (!iso) return <span className="lk-muted">{fallback}</span>;
  return (
    <time dateTime={iso} title={formatExact(iso)} suppressHydrationWarning>
      {prefix ? `${prefix} ` : null}
      {formatAgo(iso)}
    </time>
  );
}

export const fmt = (n: number) => n.toLocaleString("en-US");
