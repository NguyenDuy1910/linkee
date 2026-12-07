import { ArrowLeft, ArrowUpRightFromSquare } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ago, fmt } from "@/components/admin/format";
import { UserActions } from "@/components/admin/user-actions";
import { LogoFacebook, LogoInstagram } from "@/components/icons/brand-icons";
import { Row, RowList } from "@/components/ui/row-list";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getUserDetail } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";

export const metadata: Metadata = { title: "User" };

const METHOD = { EMAIL: "Email", GOOGLE: "Google", INSTAGRAM: "Instagram", ADMIN: "New page" } as const;

export default async function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const me = await requireAdmin();
  const { id } = await params;
  const u = await getUserDetail(id);
  if (!u) notFound();

  const usage = [
    { label: "AI drafts today", value: u.usage.aiDraftsToday, hint: `${fmt(u.usage.aiDrafts7d)} in 7 days` },
    { label: "Auto-replies today", value: u.usage.autoRepliesToday, hint: `${fmt(u.usage.autoReplies7d)} in 7 days` },
    { label: "Comments, 7 days", value: u.usage.comments7d, hint: "Received" },
    { label: "Posts published", value: u.usage.postsPublished, hint: "All time" },
  ];

  return (
    <div className="lk-admin-page lk-admin-user">
      <Link href="/admin/users" className="lk-admin-backlink">
        <ArrowLeft className="lk-icon" aria-hidden /> Users
      </Link>

      <header className="lk-admin-uhead">
        <UserAvatar name={u.name} src={u.avatarUrl} size={56} />
        <div className="lk-grow">
          <h1 className="lk-h1 lk-ellipsis">{u.name}</h1>
          <div className="lk-admin-uhead__meta">
            {u.pageUrl ? (
              <a href={u.pageUrl} target="_blank" rel="noreferrer" className="lk-admin-uhead__link">
                @{u.username}
                <ArrowUpRightFromSquare className="lk-icon lk-icon--xs" aria-hidden />
                <span className="lk-vh"> (opens their page in a new tab)</span>
              </a>
            ) : (
              <span className="lk-muted">No username yet</span>
            )}
            <Chip size="sm" variant="soft" color={u.plan === "PRO" ? "accent" : "default"}>
              {u.plan === "PRO" ? "Pro" : "Free"}
            </Chip>
            {u.isAdmin ? (
              <Chip size="sm" variant="soft" color="success">
                Admin
              </Chip>
            ) : null}
            {u.locked ? (
              <Chip size="sm" variant="soft" color="danger">
                Locked
              </Chip>
            ) : null}
          </div>
        </div>
      </header>

      <UserActions
        userId={u.id}
        name={u.name}
        plan={u.plan}
        isAdmin={u.isAdmin}
        locked={u.locked}
        lockedAt={u.lockedAt}
        isSelf={u.id === me.id}
        activeSessions={u.activeSessions}
      />

      <section aria-labelledby="account-title">
        <h2 className="lk-h3 lk-admin-sectitle" id="account-title">
          Account
        </h2>
        <div className="card lk-card lk-card--flush">
          <RowList className="lk-admin-rows">
            <Row label="Email">{u.email ?? <span className="lk-muted">{u.signUpMethod === "INSTAGRAM" ? "None (signed up with Instagram)" : "None"}</span>}</Row>
            <Row label="Signed up with">{METHOD[u.signUpMethod]}</Row>
            <Row label="Joined">
              <Ago iso={u.createdAt} />
            </Row>
            <Row label="Last sign-in">
              <Ago iso={u.lastSignInAt} fallback="No active session" />
            </Row>
            <Row label="Onboarding">{u.onboarded ? "Finished" : <span className="lk-muted">Not finished</span>}</Row>
            <Row label="Referred by">
              {u.referredBy ? (
                <a href={`/${u.referredBy}`} target="_blank" rel="noreferrer" className="lk-sublink">
                  @{u.referredBy}
                </a>
              ) : (
                <span className="lk-muted">—</span>
              )}
            </Row>
            <Row label="Referrals">{fmt(u.referrals)}</Row>
            <Row label="User ID">
              <span className="lk-mono lk-muted lk-ellipsis">{u.id}</span>
            </Row>
          </RowList>
        </div>
      </section>

      <section aria-labelledby="conn-title">
        <h2 className="lk-h3 lk-admin-sectitle" id="conn-title">
          Connections
        </h2>
        <div className="card lk-card lk-card--flush">
          {u.connections.length ? (
            u.connections.map((c) => (
              <div key={c.id} className="lk-conn">
                <span className={`lk-conn__logo ${c.provider === "INSTAGRAM" ? "lk-net-ig lk-conn__logo--ig" : "lk-net-fb lk-conn__logo--fb"}`} aria-hidden>
                  {c.provider === "INSTAGRAM" ? <LogoInstagram /> : <LogoFacebook />}
                </span>
                <div className="lk-grow">
                  <div className="lk-conn__name lk-ellipsis">{c.name}</div>
                  <div className={c.status === "ACTIVE" ? "lk-conn__sub" : "lk-conn__sub lk-conn__sub--warn"}>
                    {c.provider === "INSTAGRAM" ? "Instagram" : "Facebook Page"} ·{" "}
                    {c.status === "ACTIVE" ? "Connected" : `Needs Reconnect${c.statusMessage ? `: ${c.statusMessage}` : ""}`}
                  </div>
                </div>
                <span className="lk-small lk-muted">
                  <Ago iso={c.connectedAt} />
                </span>
              </div>
            ))
          ) : (
            <p className="lk-admin-none">No connections.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="usage-title">
        <h2 className="lk-h3 lk-admin-sectitle" id="usage-title">
          Usage
        </h2>
        <div className="lk-admin-stats lk-admin-stats--sm">
          {usage.map((s) => (
            <div key={s.label} className="card lk-card lk-admin-stat">
              <span className="lk-admin-stat__label">{s.label}</span>
              <span className="lk-admin-stat__value">{fmt(s.value)}</span>
              <span className="lk-admin-stat__hint">{s.hint}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
