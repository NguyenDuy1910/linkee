import type { Metadata } from "next";
import { requireUser } from "@/lib/data/session";
import { getReferrals, REFERRAL_MONTHS, REFERRAL_SHARE } from "@/lib/data/referrals";
import { ReferralsView } from "@/components/referrals/referrals-view";

export const metadata: Metadata = { title: "Referrals" };

export default async function ReferralsPage() {
  const user = await requireUser();
  const referrals = await getReferrals(user.id);
  return <ReferralsView referrals={referrals} share={REFERRAL_SHARE * 100} months={REFERRAL_MONTHS} />;
}
