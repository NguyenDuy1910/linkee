import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { ConnectProvider } from "@/components/ui/connect";
import { countWaiting } from "@/lib/data/comments";
import { connectionLimit, listConnections } from "@/lib/data/connections";
import { getPage } from "@/lib/data/pages";
import { requireUser } from "@/lib/data/session";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  if (!user.onboarded) redirect("/welcome");
  const [page, connections] = await Promise.all([getPage(user.id), listConnections(user.id)]);
  // The Comments badge counts only while an Instagram account is connected.
  const waiting = connections.some((c) => c.provider === "INSTAGRAM") ? await countWaiting(user.id) : 0;

  return (
    <ConnectProvider connectionCount={connections.length} plan={user.plan} limit={connectionLimit(user)}>
      <AppShell
        user={{ name: user.name, email: user.email, plan: user.plan, avatarUrl: page?.live.avatarUrl ?? null }}
        waiting={waiting}
      >
        {children}
      </AppShell>
    </ConnectProvider>
  );
}
