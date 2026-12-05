import { ChevronRight } from "@gravity-ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Ago, fmt } from "@/components/admin/format";
import { WorkerPill } from "@/components/admin/worker-pill";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getOverview } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";

// The admin layout's title template only reaches child segments, so this page sets the full title.
export const metadata: Metadata = { title: { absolute: "Overview — Linkee Admin" } };

type Tone = "warn" | "danger" | undefined;

function Stat({ label, value, hint, tone, href }: { label: string; value: string; hint?: string; tone?: Tone; href?: string }) {
  const body = (
    <>
      <span className="lk-admin-stat__label">{label}</span>
      <span className="lk-admin-stat__value">{value}</span>
      {hint ? (
        <span className="lk-admin-stat__hint" data-tone={tone}>
          {hint}
        </span>
      ) : null}
    </>
  );
  return href ? (
    <Link href={href} className="card lk-card lk-admin-stat lk-admin-stat--link">
      {body}
    </Link>
  ) : (
    <div className="card lk-card lk-admin-stat">{body}</div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

export default async function AdminOverviewPage() {
  await requireAdmin();
  const o = await getOverview();
  const proShare = o.users.total ? Math.round((o.users.pro / o.users.total) * 100) : 0;

  return (
    <div className="lk-admin-page">
      <header className="lk-admin-head">
        <div>
          <h1 className="lk-h1">Overview</h1>
          <p className="lk-sub">Today counts from 00:00 UTC.</p>
        </div>
        <WorkerPill worker={o.worker} />
      </header>

      <section className="lk-admin-stats" aria-label="Numbers">
        <Stat
          label="Users"
          value={fmt(o.users.total)}
          hint={`+${fmt(o.users.new7d)} this week${o.users.locked ? ` · ${fmt(o.users.locked)} locked` : ""}`}
          href="/admin/users"
        />
        <Stat label="Pro users" value={fmt(o.users.pro)} hint={`${proShare}% of users`} href="/admin/users?filter=pro" />
        <Stat
          label="Instagram connected"
          value={fmt(o.connections.igActive)}
          hint={o.connections.igReconnect ? `${plural(o.connections.igReconnect, "needs", "need")} Reconnect` : "All working"}
          tone={o.connections.igReconnect ? "warn" : undefined}
        />
        <Stat label="Facebook Pages" value={fmt(o.connections.facebook)} hint="For New post" />
        <Stat label="Comments today" value={fmt(o.commentsToday)} hint="Received on Instagram" />
        <Stat label="AI drafts today" value={fmt(o.aiDraftsToday)} hint={`${plural(o.autoRepliesToday, "Auto-reply", "Auto-replies")} today`} />
        <Stat
          label="AI tokens, 7 days"
          value={o.aiTokens7d.toLocaleString("en-US")}
          hint="OpenAI usage"
        />
        <Stat
          label="Failed jobs, 24h"
          value={fmt(o.jobs.failed24h)}
          hint={`${fmt(o.jobs.pending)} pending now`}
          tone={o.jobs.failed24h ? "danger" : undefined}
          href="/admin/jobs"
        />
      </section>

      <div className="lk-admin-cols">
        <section className="card lk-card lk-card--flush" aria-labelledby="newest-title">
          <div className="lk-admin-cardhead">
            <h2 className="lk-h3" id="newest-title">
              Newest users
            </h2>
            <Link href="/admin/users" className="lk-admin-more">
              All users <ChevronRight className="lk-icon lk-icon--xs" aria-hidden />
            </Link>
          </div>
          {o.newestUsers.length ? (
            <ul className="lk-admin-mini">
              {o.newestUsers.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/users/${u.id}`} className="lk-admin-mini__row">
                    <UserAvatar name={u.name} src={u.avatarUrl} size={32} />
                    <span className="lk-grow">
                      <span className="lk-admin-mini__title lk-ellipsis">{u.name}</span>
                      <span className="lk-admin-mini__sub lk-ellipsis">{u.username ? `@${u.username}` : u.email ?? "No username yet"}</span>
                    </span>
                    <span className="lk-admin-mini__time">
                      <Ago iso={u.createdAt} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lk-admin-none">No users yet.</p>
          )}
        </section>

        <section className="card lk-card lk-card--flush" aria-labelledby="failed-title">
          <div className="lk-admin-cardhead">
            <h2 className="lk-h3" id="failed-title">
              Latest failed jobs
            </h2>
            <Link href="/admin/jobs" className="lk-admin-more">
              Jobs <ChevronRight className="lk-icon lk-icon--xs" aria-hidden />
            </Link>
          </div>
          {o.failedJobs.length ? (
            <ul className="lk-admin-mini">
              {o.failedJobs.map((j) => (
                <li key={j.id}>
                  <Link href="/admin/jobs?status=FAILED" className="lk-admin-mini__row">
                    <span className="lk-grow">
                      <span className="lk-admin-mini__title lk-ellipsis lk-mono">{j.type}</span>
                      <span className="lk-admin-mini__sub lk-ellipsis lk-admin-err">{j.lastError ?? "No error message"}</span>
                    </span>
                    <span className="lk-admin-mini__time">
                      <Ago iso={j.updatedAt} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lk-admin-none">No failed jobs. All good.</p>
          )}
        </section>
      </div>
    </div>
  );
}
