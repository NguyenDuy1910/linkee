"use server";

import { redirect } from "next/navigation";
import { logInWithEmail, signUpWithEmail, type SignUpInput } from "@/lib/data/accounts";
import { completeSignIn } from "@/lib/data/session";
import type { Result } from "@/lib/data/types";

/** Sign up with email → onboarding. (Google / Instagram sign-in run through `/api/auth/google` and `/api/social/instagram/connect`.) */
export async function signUp(input: SignUpInput): Promise<Result> {
  const r = await signUpWithEmail(input);
  if (!r.ok) return r;
  redirect(await completeSignIn(r.data.user, { isNew: true }));
}

/** Log in with email → "Welcome back" toast, then My Page (or onboarding if unfinished). */
export async function logIn(email: string, password: string): Promise<Result> {
  const r = await logInWithEmail(email, password);
  if (!r.ok) return r;
  redirect(await completeSignIn(r.data.user, { isNew: false }));
}
