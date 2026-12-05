"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import * as pages from "@/lib/data/pages";
import type { PageContent, Result } from "@/lib/data/types";

/** Every My Page edit (debounced): the draft only, nothing goes live. */
export async function saveDraftAction(content: PageContent): Promise<Result<{ dirty: boolean }>> {
  const user = await requireUser();
  return pages.saveDraft(user.id, content);
}

export async function publishAction(): Promise<Result<{ username: string }>> {
  const user = await requireUser();
  const result = await pages.publish(user.id);
  if (result.ok) {
    revalidatePath(`/${result.data.username}`);
    revalidatePath("/dashboard", "layout");
  }
  return result;
}

export async function discardAction(): Promise<Result<PageContent>> {
  const user = await requireUser();
  return pages.discard(user.id);
}
