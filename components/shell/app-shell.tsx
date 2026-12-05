import type { ReactNode } from "react";
import { AvatarMenu, type ShellUser } from "@/components/shell/avatar-menu";
import { MainNav } from "@/components/shell/nav";
import { Logo } from "@/components/ui/logo";

/** Workspace frame: top bar (logo → My Page, main nav, avatar menu), the page, and the phone tab bar. */
export function AppShell({ user, waiting, children }: { user: ShellUser; waiting: number; children: ReactNode }) {
  return (
    <div className="lk-shell">
      <a className="lk-skip button button--primary button--sm" href="#main">
        Skip to content
      </a>
      <header className="lk-topbar">
        <div className="lk-topbar__inner">
          <Logo href="/dashboard/my-page" ariaLabel="Linkee — My Page" />
          <MainNav variant="top" waiting={waiting} />
          <div className="lk-topbar__end">
            <AvatarMenu user={user} />
          </div>
        </div>
      </header>
      <main id="main" className="lk-main">
        {children}
      </main>
      <MainNav variant="tabs" waiting={waiting} />
    </div>
  );
}
