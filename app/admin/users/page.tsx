import { Chip } from "@heroui/react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Ago } from "@/components/admin/format";
import { IgStatusDot } from "@/components/admin/ig-status";
import { NewPage } from "@/components/admin/new-page";
import { Pager } from "@/components/admin/pager";
import { UrlTabs } from "@/components/admin/url-tabs";
import { UserRow } from "@/components/admin/user-row";
import { BoxField } from "@/components/ui/box-field";
import { UserAvatar } from "@/components/ui/user-avatar";
import { listUsers, USER_FILTERS, type UserFilter } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";

export const metadata: Metadata = { title: "Users" };

const FILTER_LABEL: Record<UserFilter, string> = { all: "All", pro: "Pro", free: "Free", admins: "Admins", locked: "Locked" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function usersHref({ q, filter, page }: { q: string; filter: UserFilter; page?: number }) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (filter !== "all") params.set("filter", filter);
  if (page && page > 1) params.set("page", String(page));
  const s = params.toString();
  return s ? `/admin/users?${s}` : "/admin/users";
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 100);
  const filter = USER_FILTERS.find((f) => f === first(sp.filter)) ?? "all";
  const { users, counts, total, page, pageSize } = await listUsers({ q, filter, page: Number(first(sp.page)) || 1 });

  return (
    <div className="lk-admin-page">
      <header className="lk-admin-head">
        <div>
          <h1 className="lk-h1">Users</h1>
          <p className="lk-sub">{q ? `Results for “${q}”` : "Newest first. Open a user to change their plan or lock the account."}</p>
        </div>
        <NewPage />
      </header>

      <div className="lk-admin-toolbar">
        <Form action="/admin/users" className="lk-admin-search" role="search">
          <BoxField name="q" type="search" label="Search name, email or username" defaultValue={q} autoComplete="off" />
          {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
        </Form>
        <UrlTabs
          label="Show"
          value={filter}
          tabs={USER_FILTERS.map((f) => ({ id: f, label: FILTER_LABEL[f], count: counts[f], href: usersHref({ q, filter: f }) }))}
        />
      </div>

      {users.length ? (
        <div className="card lk-card lk-card--flush">
          <div className="lk-admin-urow lk-admin-urow--head" aria-hidden="true">
            <span />
            <span>Name</span>
            <span>Email</span>
            <span>Plan</span>
            <span>Instagram</span>
            <span>Joined</span>
            <span>Last sign-in</span>
            <span />
          </div>
          <ul className="lk-admin-ulist">
            {users.map((u) => (
              <UserRow key={u.id} userId={u.id} hasPage={u.username !== null} hasLogin={u.hasLogin} accessGiven={u.accessGiven}>
                <UserAvatar name={u.name} src={u.avatarUrl} size={36} className="lk-admin-urow__av" />
                <span className="lk-admin-urow__name">
                  <span className="lk-row lk-admin-urow__title">
                    <Link href={`/admin/users/${u.id}`} className="lk-admin-urow__link lk-ellipsis">
                      {u.name}
                    </Link>
                    {u.isAdmin ? <span className="lk-admin-flag">Admin</span> : null}
                    {u.locked ? <span className="lk-admin-flag" data-tone="danger">Locked</span> : null}
                  </span>
                  <span className="lk-admin-urow__sub lk-ellipsis">{u.username ? `@${u.username}` : "No username yet"}</span>
                </span>
                <span className="lk-admin-urow__email lk-ellipsis">
                  {u.email ?? <span className="lk-muted">{u.signUpMethod === "INSTAGRAM" ? "Instagram" : "—"}</span>}
                </span>
                <span className="lk-admin-urow__plan">
                  <Chip size="sm" variant="soft" color={u.plan === "PRO" ? "accent" : "default"}>
                    {u.plan === "PRO" ? "Pro" : "Free"}
                  </Chip>
                </span>
                <span className="lk-admin-urow__ig">
                  <IgStatusDot status={u.instagram} />
                </span>
                <span className="lk-admin-urow__time">
                  <Ago iso={u.createdAt} />
                </span>
                <span className="lk-admin-urow__time lk-admin-urow__last">
                  <Ago iso={u.lastSignInAt} />
                </span>
                <span className="lk-admin-urow__meta">
                  <IgStatusDot status={u.instagram} short /> · <Ago iso={u.createdAt} prefix="Joined" />
                  {u.lastSignInAt ? (
                    <>
                      {" "}
                      · <Ago iso={u.lastSignInAt} prefix="Signed in" />
                    </>
                  ) : null}
                </span>
              </UserRow>
            ))}
          </ul>
        </div>
      ) : (
        <div className="card lk-card">
          <div className="lk-empty">
            <h2>No users found</h2>
            <p>{q ? "Try another name, email or username." : "Nobody matches this filter yet."}</p>
            {q || filter !== "all" ? (
              <Link href="/admin/users" className="button button--secondary button--sm">
                Show all users
              </Link>
            ) : null}
          </div>
        </div>
      )}

      <Pager page={page} pageSize={pageSize} total={total} hrefFor={(p) => usersHref({ q, filter, page: p })} />
    </div>
  );
}
