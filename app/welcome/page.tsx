import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { listConnections } from "@/lib/data/connections";
import { getPage } from "@/lib/data/pages";
import { requireUser } from "@/lib/data/session";

export const metadata: Metadata = { title: { absolute: "Set up your page — Linkee" }, robots: { index: false } };

/** Onboarding: Profile → Design. Finishing or skipping lands on My Page with the welcome notice. */
export default async function WelcomePage() {
  const user = await requireUser();
  if (user.onboarded) redirect("/dashboard/my-page");
  const page = await getPage(user.id);
  if (!page) redirect("/dashboard/my-page");
  const igHandle = user.signUpMethod === "INSTAGRAM" ? ((await listConnections(user.id)).find((c) => c.provider === "INSTAGRAM")?.handle ?? null) : null;
  return <OnboardingFlow initialContent={page.draft ?? page.live} initialUsername={page.username} accountName={user.name} igHandle={igHandle} />;
}
