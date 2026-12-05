import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: { absolute: "Terms — Linkee.bio" }, alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
