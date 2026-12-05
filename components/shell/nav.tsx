"use client";

import { ChartColumn, Comments, Person, Thunderbolt } from "@gravity-ui/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Main destinations: top nav on desktop, bottom tab bar on phones. Referrals and Settings live in
 *  the avatar menu, so they never highlight a nav item. New post belongs to Comments. */
const NAV = [
  { href: "/dashboard/my-page", label: "My Page", Icon: Person },
  { href: "/dashboard/comments", label: "Comments", Icon: Comments },
  { href: "/dashboard/automations", label: "Automations", Icon: Thunderbolt },
  { href: "/dashboard/analytics", label: "Analytics", Icon: ChartColumn },
] as const;

function CommentsBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="lk-nav__badge">
      {count}
      <span className="lk-vh"> waiting</span>
    </span>
  );
}

/** `variant`: "top" (desktop top bar) or "tabs" (phone tab bar). `waiting` = Comments badge. */
export function MainNav({ variant, waiting }: { variant: "top" | "tabs"; waiting: number }) {
  const pathname = usePathname();
  const item = variant === "top" ? "lk-nav__item" : "lk-tabbar__item";
  return (
    <nav className={variant === "top" ? "lk-nav" : "lk-tabbar"} aria-label="Main">
      {NAV.map(({ href, label, Icon }) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} className={item} aria-current={current ? "page" : undefined}>
            <Icon className="lk-icon" aria-hidden />
            <span>{label}</span>
            {href === "/dashboard/comments" ? <CommentsBadge count={waiting} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
