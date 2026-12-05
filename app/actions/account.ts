"use server";

import { revalidatePath } from "next/cache";
import { changeUsername as changeUsernameData, checkUsername, setPagePublic as setPagePublicData, type UsernameCheck } from "@/lib/data/accounts";
import { getCurrentUser, requireUser } from "@/lib/data/session";
import type { Result } from "@/lib/data/types";

/**
 * Live username availability (Sign up, onboarding, Settings). Your own username counts as available:
 * "This is your current address" in Settings, plain "… is available" while setting up (`setup: true`).
 */
export async function checkUsernameAction(username: string, { setup = false }: { setup?: boolean } = {}): Promise<UsernameCheck> {
  const user = await getCurrentUser();
  return checkUsername(username, { exceptUserId: user?.id, ownIsCurrent: !setup });
}

/** Settings › Account › Username. */
export async function changeUsername(username: string): Promise<Result<{ username: string }>> {
  const user = await requireUser();
  const r = await changeUsernameData(user.id, username);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Settings › Account › Public page. */
export async function setPagePublic(isPublic: boolean): Promise<Result> {
  const user = await requireUser();
  const r = await setPagePublicData(user.id, isPublic);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}
