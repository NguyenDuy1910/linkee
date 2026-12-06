"use client";

import { Gear, LayoutCellsLarge, ListCheck, Persons, Sparkles } from "@gravity-ui/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/admin", label: "Overview", Icon: LayoutCellsLarge },
  { href: "/admin/users", label: "Users", Icon: Persons },
  { href: "/admin/jobs", label: "Jobs", Icon: ListCheck },
  { href: "/admin/prompts", label: "Prompts", Icon: Sparkles },
  { href: "/admin/settings", label: "Settings", Icon: Gear },
] as const;

/** Sidebar nav on desktop, a scrolling row under the top bar on phones. `failedJobs` = Jobs badge. */
export function AdminNav({ failedJobs }: { failedJobs: number }) {
  const pathname = usePathname();
  return (
    <nav className="lk-admin__nav" aria-label="Admin">
      {NAV.map(({ href, label, Icon }) => {
        const current = href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} className="lk-admin__navitem" aria-current={current ? "page" : undefined}>
            <Icon className="lk-icon" aria-hidden />
            <span>{label}</span>
            {href === "/admin/jobs" && failedJobs > 0 ? (
              <span className="lk-admin__badge">
                {failedJobs}
                <span className="lk-vh"> failed</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
