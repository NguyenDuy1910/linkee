import { ArrowDown, ArrowUp, EyeSlash } from "@gravity-ui/icons";
import { Chip as HeroChip } from "@heroui/react";
import Link from "next/link";
import type { AnalyticsSummary, DayStat } from "@/lib/data/types";
import { RangePicker } from "@/components/analytics/range-picker";

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (r: number) => `${(r * 100).toFixed(1)}%`;
const dayLabel = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Change vs the previous period of the same length; click rate changes in percentage points. */
function Change({ now, before, range, points = false }: { now: number; before: number; range: number; points?: boolean }) {
  // Nothing to compare with (new page): a percentage change from zero means nothing.
  if (!points && before === 0) return <span className="lk-stat__change"><span className="lk-stat__vs">No data for the previous {range} days</span></span>;
  const diff = points ? (now - before) * 100 : ((now - before) / before) * 100;
  const up = diff >= 0;
  const text = points ? `${up ? "+" : "−"}${Math.abs(diff).toFixed(1)} pts` : `${up ? "+" : "−"}${Math.abs(Math.round(diff))}%`;
  return (
    <span className="lk-stat__change" data-trend={up ? "up" : "down"}>
      {up ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
      {text}
      <span className="lk-stat__vs"> vs previous {range} days</span>
    </span>
  );
}

function StatCard({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="card lk-card lk-stat">
      <span className="lk-stat__label">{label}</span>
      <span className="lk-stat__value">{value}</span>
      {children}
    </div>
  );
}

function BarChart({ days }: { days: DayStat[] }) {
  const n = days.length;
  const max = Math.max(...days.map((d) => Math.max(d.views, d.clicks)));
  const min = Math.min(...days.map((d) => d.views));
  // Round the axis up to 1, 2 or 5 × 10ⁿ so 3 views and 3,000 views both fill the chart.
  const step = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const top = [1, 2, 5, 10].map((m) => m * step).find((v) => v >= max) ?? 10 * step;
  const W = 10;
  const H = 120;
  return (
    <div className="card lk-card lk-chart">
      <div className="lk-chart__head">
        <h2 className="lk-wcard__h2">Views and clicks per day</h2>
        <span className="lk-chart__legend">
          <span>
            <i className="lk-chart__key lk-chart__key--v" />
            Views
          </span>
          <span>
            <i className="lk-chart__key lk-chart__key--c" />
            Clicks
          </span>
        </span>
      </div>
      <div className="lk-chart__plot">
        <span className="lk-chart__y" aria-hidden>
          <span>{fmt(top)}</span>
          <span>0</span>
        </span>
        <svg
          viewBox={`0 0 ${n * W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Views and clicks per day for the last ${n} days. Views ranged from ${fmt(min)} to ${fmt(max)} a day.`}
        >
          {days.map((d, i) => {
            const hv = (d.views / top) * H;
            const hc = (d.clicks / top) * H;
            return (
              <g key={d.date}>
                <title>{`${dayLabel(d.date)}: ${fmt(d.views)} views, ${fmt(d.clicks)} clicks`}</title>
                <rect className="lk-chart__v" x={i * W + 1} y={H - hv} width={W - 2} height={hv} rx={1.5} />
                <rect className="lk-chart__c" x={i * W + 1} y={H - hc} width={W - 2} height={hc} rx={1.5} />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="lk-chart__x" aria-hidden>
        <span>{dayLabel(days[0].date)}</span>
        <span>{dayLabel(days[Math.floor((n - 1) / 2)].date)}</span>
        <span>Today</span>
      </div>
      <details className="lk-chart__table">
        <summary>Show as a table</summary>
        <table className="lk-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Views</th>
              <th scope="col">Clicks</th>
            </tr>
          </thead>
          <tbody>
            {days
              .map((d, i) => (
                <tr key={d.date}>
                  <th scope="row">{i === n - 1 ? "Today" : dayLabel(d.date)}</th>
                  <td>{fmt(d.views)}</td>
                  <td>{fmt(d.clicks)}</td>
                </tr>
              ))
              .reverse()}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function AnalyticsView({ summary }: { summary: AnalyticsSummary }) {
  const { range, days, totals, previous, topLinks } = summary;
  const rate = totals.views ? totals.clicks / totals.views : 0;
  const prevRate = previous.views ? previous.clicks / previous.views : 0;
  return (
    <div className="lk-analytics">
      <h1 className="lk-vh">Analytics</h1>
      <div className="lk-analytics__bar">
        <RangePicker range={range} />
      </div>
      <div className="lk-stats">
        <StatCard label="Views" value={fmt(totals.views)}>
          <Change now={totals.views} before={previous.views} range={range} />
        </StatCard>
        <StatCard label="Clicks" value={fmt(totals.clicks)}>
          <Change now={totals.clicks} before={previous.clicks} range={range} />
        </StatCard>
        <StatCard label="Click rate" value={pct(rate)}>
          {previous.views ? <Change now={rate} before={prevRate} range={range} points /> : <Change now={0} before={0} range={range} />}
        </StatCard>
      </div>
      <BarChart days={days} />
      <div className="card lk-card lk-card--flush lk-toplinks">
        <h2 className="lk-wcard__h2 lk-toplinks__title">Top links</h2>
        <table className="lk-table">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Clicks</th>
              <th scope="col">Click rate</th>
            </tr>
          </thead>
          <tbody>
            {topLinks.length ? (
              topLinks.map((l) => (
                <tr key={`${l.kind}-${l.linkId}`} data-hidden={l.visible ? undefined : "true"}>
                  <th scope="row">
                    <span className="lk-toplinks__name">
                      <span className="lk-ellipsis">{l.title}</span>
                      {l.kind !== "link" && (
                        <HeroChip size="sm" color="accent" variant="soft">
                          {l.kind === "service" ? "Service" : "Offer"}
                        </HeroChip>
                      )}
                      {!l.visible && (
                        <HeroChip size="sm">
                          <EyeSlash aria-hidden />
                          Hidden
                        </HeroChip>
                      )}
                    </span>
                  </th>
                  <td>{fmt(l.clicks)}</td>
                  <td>{totals.views ? pct(l.clicks / totals.views) : "—"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} style={{ textAlign: "left", color: "var(--muted)" }}>
                  No links yet. Add one on <Link href="/dashboard/my-page">My Page</Link>.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
