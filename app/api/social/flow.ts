import "server-only";
import { cookies } from "next/headers";
import { randomToken, safeEqual, sha256 } from "@/lib/crypto";
import { setFlash } from "@/lib/flash";

/**
 * Shared bits of the OAuth route handlers (Google sign-in, Instagram sign-in / connect, Facebook
 * connect). Results reach the UI as a flash toast + redirect, never as query-string errors.
 */

export type SignInIntent = "signup" | "login";

export const parseIntent = (v: string | null | undefined): SignInIntent => (v === "signup" ? "signup" : "login");

/** Only paths inside the app (no protocol-relative or external URLs). */
export function safeNext(next: string | null | undefined, fallback = "/dashboard/settings"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

/** `?ref=` is a username; anything else is dropped. */
export function cleanRef(ref: string | null | undefined): string | undefined {
  const v = ref?.trim().toLowerCase();
  return v && /^[a-z0-9._-]{1,30}$/.test(v) ? v : undefined;
}

/** Where a sign-in that didn't happen sends people back. */
export function authPage(intent: SignInIntent, ref?: string | null): string {
  if (intent === "login") return "/login";
  return ref ? `/signup?ref=${encodeURIComponent(ref)}` : "/signup";
}

const bindCookie = (provider: string) => `linkee_oauth_${provider}`;

/**
 * Ties an anonymous sign-in to this browser: a random secret in a short-lived httpOnly cookie, its
 * hash in the signed state. Google also uses the secret as the PKCE verifier.
 */
export async function startBinding(provider: string): Promise<{ secret: string; bind: string }> {
  const secret = randomToken();
  (await cookies()).set(bindCookie(provider), secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
    maxAge: 600,
  });
  return { secret, bind: sha256(secret) };
}

/** The secret from `startBinding` when it matches the state's `bind`; the cookie is cleared either way. */
export async function takeBinding(provider: string, bind: string | undefined): Promise<string | null> {
  const store = await cookies();
  const secret = store.get(bindCookie(provider))?.value;
  store.delete({ name: bindCookie(provider), path: "/api" });
  return secret && bind && safeEqual(sha256(secret), bind) ? secret : null;
}

export async function flashError(title: string, description?: string): Promise<void> {
  await setFlash({ title, description, tone: "danger", timeout: 8000 });
}

export const EXPIRED_LINK = "This link expired or was started in another browser. Please try again.";
