import { ArrowLeft } from "@gravity-ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/ui/logo";
import { countFailedJobs } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";

export const metadata: Metadata = {
  title: { default: "Linkee Admin", template: "%s — Linkee Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  const failedJobs = await countFailedJobs();
  return (
    <div className="lk-admin">
      <a className="lk-skip button button--primary button--sm" href="#main">
        Skip to content
      </a>
      <aside className="lk-admin__side">
        <div className="lk-admin__brand">
          <Logo href="/admin" ariaLabel="Linkee Admin home" />
          <span className="lk-admin__tag">Admin</span>
        </div>
        <AdminNav failedJobs={failedJobs} />
        <Link href="/dashboard/my-page" className="lk-admin__navitem lk-admin__back">
          <ArrowLeft className="lk-icon" aria-hidden />
          <span>Back to app</span>
        </Link>
      </aside>
      <main id="main" className="lk-admin__main">
        {children}
      </main>
    </div>
  );
}
