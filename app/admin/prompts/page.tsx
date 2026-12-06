import type { Metadata } from "next";
import { PromptsView } from "@/components/admin/prompts-view";
import { requireAdmin } from "@/lib/data/session";
import { listPrompts } from "@/lib/data/prompts";

export const metadata: Metadata = { title: "Prompts" };

export default async function AdminPromptsPage() {
  await requireAdmin();
  const prompts = await listPrompts();
  return (
    <div className="lk-admin-page lk-admin-prompts">
      <header className="lk-admin-head">
        <div>
          <h1 className="lk-h1">Prompts</h1>
          <p className="lk-sub">
            These are the instructions. Linkee always adds the creator&apos;s Reply style (tone, language, about), the comment thread and the
            output format.
          </p>
        </div>
      </header>
      <PromptsView prompts={prompts} />
    </div>
  );
}
