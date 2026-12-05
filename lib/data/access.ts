import "server-only";
import { db } from "@/lib/db";
import type { SocialAccount } from "@/lib/generated/prisma/client";
import type { Result } from "@/lib/data/types";

/**
 * Small lookups shared by every `lib/data` module (plan checks, the Instagram account behind
 * Comments / Automations). Plain Prisma reads; no caching beyond the request.
 */

export async function isPro(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { plan: true } });
  return user?.plan === "PRO";
}

/** The user's Instagram account (Comments, Automations and Auto-reply work on the first one). */
export async function instagramAccount(userId: string): Promise<SocialAccount | null> {
  return db.socialAccount.findFirst({ where: { userId, provider: "INSTAGRAM" }, orderBy: { createdAt: "asc" } });
}

/** Instagram connected and working (not waiting for Reconnect). */
export async function igReady(userId: string): Promise<boolean> {
  return (await instagramAccount(userId))?.status === "ACTIVE";
}

export const iso = (d: Date) => d.toISOString();
export const isoOrNull = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export const ok = <T = null>(data: T): Result<T> => ({ ok: true, data });
export const fail = (error: string, fieldErrors?: Record<string, string>): Result<never> =>
  fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
