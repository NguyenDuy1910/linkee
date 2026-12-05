import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: { absolute: "Delete your data — Linkee.bio" }, alternates: { canonical: "/data-deletion" } };

export default function DataDeletionPage() {
  return <LegalPage doc="data-deletion" />;
}
