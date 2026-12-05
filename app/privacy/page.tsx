import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: { absolute: "Privacy — Linkee.bio" }, alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
