"use server";

import { revalidatePath } from "next/cache";
import { requirePageOwner } from "@/lib/data/session";
import * as pages from "@/lib/data/pages";
import type { PageContent, Result } from "@/lib/data/types";

/**
 * My Page actions. `ownerId`: set only by Admin › Users › Edit page (admins edit that account's page);
 * anyone else gets a 404 for a page that isn't theirs.
 */

/** Every My Page edit (debounced): the draft only, nothing goes live. */
export async function saveDraftAction(content: PageContent, ownerId?: string): Promise<Result<{ dirty: boolean }>> {
  const owner = await requirePageOwner(ownerId);
  return pages.saveDraft(owner.id, content);
}

export async function publishAction(ownerId?: string): Promise<Result<{ username: string }>> {
  const owner = await requirePageOwner(ownerId);
  const result = await pages.publish(owner.id);
  if (result.ok) {
    revalidatePath(`/${result.data.username}`);
    revalidatePath("/dashboard", "layout");
    if (ownerId) revalidatePath("/admin/users", "layout");
  }
  return result;
}

export async function discardAction(ownerId?: string): Promise<Result<PageContent>> {
  const owner = await requirePageOwner(ownerId);
  return pages.discard(owner.id);
}
