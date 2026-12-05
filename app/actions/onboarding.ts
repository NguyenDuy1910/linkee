"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dismissWelcome, finishOnboarding, skipOnboarding, type OnboardingInput } from "@/lib/data/accounts";
import { requireUser } from "@/lib/data/session";
import type { Result } from "@/lib/data/types";

/** "Create my page" → My Page with the welcome notice. */
export async function finishOnboardingAction(input: OnboardingInput): Promise<Result> {
  const user = await requireUser();
  const r = await finishOnboarding(user.id, input);
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  redirect("/dashboard/my-page");
}

/** "Skip for now": keeps what's filled in (an unusable username keeps the current one). */
export async function skipOnboardingAction(input: OnboardingInput): Promise<never> {
  const user = await requireUser();
  await skipOnboarding(user.id, input);
  revalidatePath("/", "layout");
  redirect("/dashboard/my-page");
}

/** My Page's welcome notice was closed. */
export async function dismissWelcomeAction(): Promise<Result> {
  const user = await requireUser();
  const r = await dismissWelcome(user.id);
  revalidatePath("/dashboard/my-page");
  return r;
}
