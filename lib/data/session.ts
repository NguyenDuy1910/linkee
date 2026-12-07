import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { randomToken, sha256 } from "@/lib/crypto";
import { toUser, USER_SELECT } from "@/lib/data/accounts";
import { countWaiting } from "@/lib/data/comments";
import type { User } from "@/lib/data/types";
import { setFlash } from "@/lib/flash";
import { db } from "@/lib/db";

/**
 * Database sessions: the httpOnly cookie holds a random token, the `Session` row only its SHA-256,
 * so a leaked database can't be replayed as cookies. Log out deletes the row.
 */
export const SESSION_COOKIE = "linkee_session";
const SESSION_TTL_MS = 30 * 86_400_000;

/** Current user, or null (also for a locked account). Cached per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: { expiresAt: true, user: { select: { ...USER_SELECT, lockedAt: true } } },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || session.user.lockedAt) return null;
  return toUser(session.user);
});

/** Every workspace page, server action and route handler that needs a user calls this. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** /admin pages and admin actions: anyone else gets a 404, so the area doesn't advertise itself. */
export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user?.isAdmin) notFound();
  return user;
}

export type PageOwner = { id: string; plan: User["plan"] };

/**
 * Whose page `user` may edit: their own (no `ownerId`, or their own id), or — admins only (Admin ›
 * Users › Edit page) — the account `ownerId`. Null otherwise (or when that account doesn't exist).
 */
export async function pageOwnerFor(user: User, ownerId?: string | null): Promise<PageOwner | null> {
  if (!ownerId || ownerId === user.id) return { id: user.id, plan: user.plan };
  if (!user.isAdmin) return null;
  return db.user.findUnique({ where: { id: ownerId }, select: { id: true, plan: true } });
}

/** My Page actions: the page owner per `pageOwnerFor`; anyone else gets a 404. */
export async function requirePageOwner(ownerId?: string | null): Promise<PageOwner> {
  const owner = await pageOwnerFor(await requireUser(), ownerId);
  if (!owner) notFound();
  return owner;
}

/** Server functions / route handlers only (cookies can't be set while rendering). */
export async function startSession(userId: string): Promise<void> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt } });
  // Housekeeping: this user's expired sessions.
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Signed in (email, Google or Instagram): starts the session and returns where to go. New accounts
 * set up their page; existing ones get the "Welcome back" toast, then My Page (or onboarding if
 * unfinished). Server functions / route handlers only.
 */
export async function completeSignIn(user: User, { isNew, provider }: { isNew: boolean; provider?: "Google" | "Instagram" }): Promise<string> {
  await startSession(user.id);
  if (isNew) return "/welcome";
  const waiting = await countWaiting(user.id);
  const since = waiting ? `${waiting} new ${waiting === 1 ? "comment" : "comments"} since your last visit.` : "";
  const first = user.name.trim().split(/\s+/)[0];
  await setFlash({
    title: first ? `Welcome back, ${first}` : "Welcome back",
    description: (provider ? `You already have an account, so ${provider} logged you in. ${since}` : since).trim() || undefined,
  });
  return user.onboarded ? "/dashboard/my-page" : "/welcome";
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  store.delete(SESSION_COOKIE);
}
