import type { Metadata } from "next";
import { requireUser } from "@/lib/data/session";
import { getPage } from "@/lib/data/pages";
import { listConnections } from "@/lib/data/connections";
import { AccountSection } from "@/components/settings/account-section";
import { ConnectionsSection } from "@/components/settings/connections-section";
import { PlanSection } from "@/components/settings/plan-section";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [page, connections] = await Promise.all([getPage(user.id), listConnections(user.id)]);
  return (
    <div className="lk-settings">
      <div className="lk-pagehead">
        <h1 className="lk-h1">Settings</h1>
      </div>
      <AccountSection email={user.email || "—"} username={page?.username ?? ""} isPublic={page?.isPublic ?? true} />
      <ConnectionsSection connections={connections} />
      <PlanSection plan={user.plan} />
    </div>
  );
}
