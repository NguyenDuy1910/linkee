import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { proFeatures } from "@/components/ui/pro";
import { ConnectProvider } from "@/components/ui/connect";
import { UpgradeProvider } from "@/components/ui/upgrade";
import { countWaiting } from "@/lib/data/comments";
import { listConnections } from "@/lib/data/connections";
import { getPage } from "@/lib/data/pages";
import { requireUser } from "@/lib/data/session";
import { getAppSettings, plansFrom } from "@/lib/data/settings";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  if (!user.onboarded) redirect("/welcome");
  const [page, connections, settings] = await Promise.all([getPage(user.id), listConnections(user.id), getAppSettings()]);
  const plans = plansFrom(settings);
  // The Comments badge counts only while an Instagram account is connected.
  const waiting = connections.some((c) => c.provider === "INSTAGRAM") ? await countWaiting(user.id) : 0;

  return (
    <UpgradeProvider upgradeUrl={settings.upgradeUrl} proFeatures={proFeatures(plans.PRO)}>
      <ConnectProvider
        connectionCount={connections.length}
        plan={user.plan}
        limit={plans[user.plan].maxSocialAccounts}
        proLimit={plans.PRO.maxSocialAccounts}
      >
        <AppShell
          user={{ name: user.name, email: user.email, plan: user.plan, avatarUrl: page?.live.avatarUrl ?? null, isAdmin: user.isAdmin }}
          waiting={waiting}
        >
          {children}
        </AppShell>
      </ConnectProvider>
    </UpgradeProvider>
  );
}
