import { buttonVariants } from "@heroui/react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { MktNavScroll } from "@/components/marketing/mkt-nav-scroll";
import { Logo } from "@/components/ui";

export const CONTACT = "hello@linkee.bio";
export const INSTAGRAM_URL = "https://instagram.com/linkee.bio";

const FOOT_LINKS: [string, string][] = [
  ["Contact", `mailto:${CONTACT}`],
  ["Terms", "/terms"],
  ["Privacy", "/privacy"],
  ["Delete your data", "/data-deletion"],
  ["Instagram", INSTAGRAM_URL],
];

/** Landing and legal pages: floating nav, content, footer. */
export function MktPage({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  return (
    <div className="lk-mktpage">
      <MktNavScroll>
        <div className="lk-mkt-nav__inner">
          <Logo href="/" label="Linkee.bio" ariaLabel="Linkee home" />
          <NextLink
            href={signedIn ? "/dashboard/my-page" : "/login"}
            className={buttonVariants({ variant: "primary", size: "sm", className: "lk-mkt-nav__cta" })}
          >
            {signedIn ? "My Page" : "Log in"}
          </NextLink>
        </div>
      </MktNavScroll>
      {children}
      <footer className="lk-footer">
        <div className="lk-footer__inner">
          <Logo href="/" label="Linkee.bio" />
          <nav className="lk-footer__links" aria-label="Footer">
            {FOOT_LINKS.map(([title, href]) =>
              href.startsWith("/") ? (
                <NextLink key={title} href={href}>
                  {title}
                </NextLink>
              ) : (
                <a key={title} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
                  {title}
                </a>
              ),
            )}
          </nav>
          <span>© 2026 Linkee.bio</span>
        </div>
      </footer>
    </div>
  );
}
