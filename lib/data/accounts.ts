import "server-only";
import { BIO_MAX, DISPLAY_NAME_MAX, isReservedSlug, themeSchema, type Theme } from "@/lib/bio";
import {
  EMAIL_PATTERN,
  PASSWORD_MAX,
  PASSWORD_MIN,
  normalizeEmail,
  normalizeHandle,
  normalizeUsername,
  usernameCandidates,
  usernameShapeError,
} from "@/lib/data/account-rules";
import { fail, ok } from "@/lib/data/access";
import { connectionLimit, connectionLimitMessage, instagramAccountFields, saveInstagramConnections } from "@/lib/data/connections";
import { createPageForUser } from "@/lib/data/pages";
import { getAppSettings } from "@/lib/data/settings";
import type { Result, User } from "@/lib/data/types";
import { db } from "@/lib/db";
import { isGoogleConfigured, isInstagramConfigured } from "@/lib/env";
import { Prisma } from "@/lib/generated/prisma/client";
import { saveUpload } from "@/lib/media";
import { hashPassword, verifyPassword } from "@/lib/password";

/**
 * Accounts: username rules, sign up / log in (email, Google, Instagram), onboarding and the
 * Settings › Account changes. Every page lives at linkee.bio/<BioPage.slug>.
 */

export interface UsernameCheck {
  available: boolean;
  /** Error ("That username is reserved") or confirmation ("linkee.bio/x is available"); null when empty. */
  message: string | null;
  /** A free alternative when the username is taken. */
  suggestion: string | null;
}

// ───────────────────────────── User rows → domain ─────────────────────────────

/** Columns behind the domain `User` (shared with the session lookup). */
export const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  plan: true,
  signUpMethod: true,
  onboardedAt: true,
  showWelcome: true,
  isAdmin: true,
  createdAt: true,
  referredBy: { select: { bioPage: { select: { slug: true } } } },
} satisfies Prisma.UserSelect;

export type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email ?? "",
    name: row.name ?? "",
    plan: row.plan,
    signUpMethod: row.signUpMethod,
    referredBy: row.referredBy?.bioPage?.slug ?? null,
    onboarded: row.onboardedAt !== null,
    showWelcome: row.showWelcome,
    isAdmin: row.isAdmin,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadUser(userId: string): Promise<User> {
  return toUser(await db.user.findUniqueOrThrow({ where: { id: userId }, select: USER_SELECT }));
}

/** Which "Continue with …" buttons work on this server (credentials configured). */
export function signInProviders(): { google: boolean; instagram: boolean } {
  return { google: isGoogleConfigured(), instagram: isInstagramConfigured() };
}

// ───────────────────────────── Usernames ─────────────────────────────

/** Who holds `username` (user id), or null when it's free. */
async function ownerOf(username: string): Promise<string | null> {
  const page = await db.bioPage.findUnique({ where: { slug: username }, select: { userId: true } });
  return page?.userId ?? null;
}

async function isFree(username: string, exceptUserId?: string): Promise<boolean> {
  if (usernameShapeError(username) || isReservedSlug(username)) return false;
  const owner = await ownerOf(username);
  return owner === null || owner === exceptUserId;
}

/** First free username built from an @handle, an email name or a name. */
export async function suggestUsername(raw: string, exceptUserId?: string): Promise<string> {
  const candidates = usernameCandidates(raw);
  const usable = candidates.filter((c) => !usernameShapeError(c) && !isReservedSlug(c));
  const taken = await db.bioPage.findMany({
    where: { slug: { in: usable }, ...(exceptUserId ? { userId: { not: exceptUserId } } : {}) },
    select: { slug: true },
  });
  const takenSet = new Set(taken.map((p) => p.slug));
  return usable.find((c) => !takenSet.has(c)) ?? `${candidates[0].slice(0, 26)}${Date.now() % 10_000}`;
}

/**
 * Availability of a username. `exceptUserId`: the asking user's own username counts as free — shown
 * as "This is your current address" (Settings), or as plainly available while setting up (`ownIsCurrent: false`).
 */
export async function checkUsername(
  raw: string,
  { exceptUserId, ownIsCurrent = true }: { exceptUserId?: string; ownIsCurrent?: boolean } = {},
): Promise<UsernameCheck> {
  const username = normalizeUsername(raw);
  const shape = usernameShapeError(username);
  if (shape) return { available: false, message: username ? shape : null, suggestion: null };
  const owner = await ownerOf(username);
  if (exceptUserId && owner === exceptUserId)
    return { available: true, message: ownIsCurrent ? "This is your current address" : `linkee.bio/${username} is available`, suggestion: null };
  if (isReservedSlug(username)) return { available: false, message: "That username is reserved", suggestion: null };
  if (owner) {
    const studio = `${username}.studio`;
    return {
      available: false,
      message: `linkee.bio/${username} is taken`,
      suggestion: (await isFree(studio, exceptUserId)) ? studio : await suggestUsername(username, exceptUserId),
    };
  }
  return { available: true, message: `linkee.bio/${username} is available`, suggestion: null };
}

/** Error text for a username the user is about to keep, or null when it's theirs to take. */
export async function usernameError(raw: string, exceptUserId?: string): Promise<string | null> {
  const r = await checkUsername(raw, { exceptUserId });
  return r.available ? null : (r.message ?? "Choose a username");
}

export function isUniqueViolation(err: unknown, field: string): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") return false;
  // `meta` differs between engines (`target`) and driver adapters (`driverAdapterError…fields`).
  const meta = JSON.stringify(err.meta ?? {});
  return meta === "{}" || meta.includes(`"${field}"`);
}

// ───────────────────────────── Referrals ─────────────────────────────

/** The referrer behind `?ref=<username>`, when that page exists. */
async function referrer(ref: string | null | undefined): Promise<{ userId: string; displayName: string; slug: string } | null> {
  const slug = ref ? normalizeUsername(ref) : "";
  if (!slug || usernameShapeError(slug)) return null;
  return db.bioPage.findUnique({ where: { slug }, select: { userId: true, displayName: true, slug: true } });
}

/** Display name of the creator behind `?ref=<username>`, or null when nobody has that page. */
export async function getReferrerName(ref: string | null | undefined): Promise<string | null> {
  const page = await referrer(ref);
  return page ? page.displayName || page.slug : null;
}

// ───────────────────────────── Account creation ─────────────────────────────

interface NewAccount {
  email: string | null;
  name: string;
  passwordHash: string | null;
  googleSub?: string;
  method: User["signUpMethod"];
  username: string;
  ref?: string | null;
}

/** User + page in one transaction. `extra` runs inside it (e.g. the Instagram connection). */
async function createAccount(input: NewAccount, extra?: (tx: Prisma.TransactionClient, userId: string) => Promise<void>): Promise<string> {
  const referredById = (await referrer(input.ref))?.userId ?? null;
  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        name: input.name || null,
        passwordHash: input.passwordHash,
        googleSub: input.googleSub,
        signUpMethod: input.method,
        referredById,
      },
      select: { id: true },
    });
    await createPageForUser(tx, user.id, input.username, input.name);
    await extra?.(tx, user.id);
    return user.id;
  });
}

/**
 * Accounts created from Google / Instagram get a suggested username; another sign-up can grab it
 * between the check and the insert, so retry with a fresh suggestion once.
 */
async function createWithSuggestedUsername(
  input: Omit<NewAccount, "username">,
  seed: string,
  extra?: (tx: Prisma.TransactionClient, userId: string) => Promise<void>,
): Promise<string> {
  try {
    return await createAccount({ ...input, username: await suggestUsername(seed) }, extra);
  } catch (err) {
    if (!isUniqueViolation(err, "slug")) throw err;
    return createAccount({ ...input, username: await suggestUsername(`${seed}${Date.now() % 1000}`) }, extra);
  }
}

// ───────────────────────────── Email ─────────────────────────────

export interface SignUpInput {
  username: string;
  name: string;
  email: string;
  password: string;
  ref?: string | null;
}

const EMAIL_EXISTS: Result<never> = { ok: false, error: "EMAIL_EXISTS", fieldErrors: { email: "An account with this email already exists." } };

/** Admin › Settings closed sign-ups: no new accounts by any method. */
export const SIGNUPS_CLOSED = "New sign-ups are paused right now. Existing accounts can still log in.";
/** Admin locked the account: no sign-in by any method. */
export const ACCOUNT_LOCKED = "This account is locked. Contact hello@linkee.bio.";

async function signupsOpen(): Promise<boolean> {
  return (await getAppSettings()).signupsOpen;
}

/** Thrown-free: field problems come back as `fieldErrors` (keys: username, name, email, password). */
export async function signUpWithEmail(input: SignUpInput): Promise<Result<{ user: User }>> {
  if (!(await signupsOpen())) return fail(SIGNUPS_CLOSED);
  const username = normalizeUsername(input.username);
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const fieldErrors: Record<string, string> = {};
  const uErr = await usernameError(username);
  if (uErr) fieldErrors.username = uErr;
  if (!name) fieldErrors.name = "Add your name";
  else if (name.length > DISPLAY_NAME_MAX) fieldErrors.name = `Keep your name under ${DISPLAY_NAME_MAX} characters`;
  if (!EMAIL_PATTERN.test(email) || email.length > 254) fieldErrors.email = email ? "That email doesn't look right" : "Add your email";
  if (input.password.length < PASSWORD_MIN) fieldErrors.password = `Use at least ${PASSWORD_MIN} characters`;
  else if (input.password.length > PASSWORD_MAX) fieldErrors.password = `Use at most ${PASSWORD_MAX} characters`;
  if (Object.keys(fieldErrors).length) return fail("Check the highlighted fields", fieldErrors);
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) return EMAIL_EXISTS;

  try {
    const userId = await createAccount({ email, name, passwordHash: await hashPassword(input.password), method: "EMAIL", username, ref: input.ref });
    return ok({ user: await loadUser(userId) });
  } catch (err) {
    if (isUniqueViolation(err, "email")) return EMAIL_EXISTS;
    if (isUniqueViolation(err, "slug")) {
      const msg = `linkee.bio/${username} is taken`;
      return fail("Check the highlighted fields", { username: msg });
    }
    throw err;
  }
}

const LOGIN_MISMATCH = "That email and password don't match.";

export async function logInWithEmail(rawEmail: string, password: string): Promise<Result<{ user: User }>> {
  const email = normalizeEmail(rawEmail);
  const fieldErrors: Record<string, string> = {};
  if (!email) fieldErrors.email = "Add your email";
  if (!password) fieldErrors.password = "Add your password";
  if (Object.keys(fieldErrors).length) return fail("Check the highlighted fields", fieldErrors);
  if (password.length > PASSWORD_MAX) return fail(LOGIN_MISMATCH);
  const row = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true, lockedAt: true } });
  // Google / Instagram accounts have no password: same answer as a wrong one.
  if (!row?.passwordHash || !(await verifyPassword(password, row.passwordHash))) return fail(LOGIN_MISMATCH);
  if (row.lockedAt) return fail(ACCOUNT_LOCKED);
  return ok({ user: await loadUser(row.id) });
}

// ───────────────────────────── Google / Instagram ─────────────────────────────

/** Verified claims from Google's ID token. */
export interface GoogleProfile {
  sub: string;
  /** Verified by Google (callers reject unverified emails). */
  email: string;
  name: string;
}

/** An Instagram professional account shared through Unified Login (one login can share several). */
export interface InstagramLogin {
  /** Instagram professional account ID (webhook `entry.id`). */
  igUserId: string;
  username: string;
  name: string | null;
  bio: string;
  profilePictureUrl: string | null;
  scopes: string[];
  /** System user token shared by every account of the login; stored encrypted, never returned. */
  accessToken: string;
  /** null = never expires. */
  tokenExpiresAt: Date | null;
  /** Status note when a needed permission wasn't granted. */
  statusMessage: string | null;
}

export type SignInResult = Result<{ user: User; isNew: boolean; socialAccountIds?: string[] }>;

/**
 * Continue with Google / Instagram. An existing account (same Google account or verified email, or
 * the account one of these Instagram accounts is connected to) logs in; otherwise a new account is
 * created. Instagram also connects the shared Instagram accounts (with their fresh token).
 */
export async function signInWithProvider(provider: "GOOGLE", profile: GoogleProfile, opts?: { ref?: string | null }): Promise<SignInResult>;
export async function signInWithProvider(provider: "INSTAGRAM", accounts: InstagramLogin[], opts?: { ref?: string | null }): Promise<SignInResult>;
export async function signInWithProvider(
  provider: "GOOGLE" | "INSTAGRAM",
  profile: GoogleProfile | InstagramLogin[],
  { ref }: { ref?: string | null } = {},
): Promise<SignInResult> {
  return provider === "GOOGLE" ? signInWithGoogle(profile as GoogleProfile, ref) : signInWithInstagram(profile as InstagramLogin[], ref);
}

async function signInWithGoogle(profile: GoogleProfile, ref: string | null | undefined): Promise<SignInResult> {
  const email = normalizeEmail(profile.email);
  if (!profile.sub || !EMAIL_PATTERN.test(email)) return fail("Google didn't share an email address.");

  const bySub = await db.user.findUnique({ where: { googleSub: profile.sub }, select: { id: true, lockedAt: true } });
  if (bySub?.lockedAt) return fail(ACCOUNT_LOCKED);
  if (bySub) return ok({ user: await loadUser(bySub.id), isNew: false });

  // Also claims a page an admin made and gave access to with this email (Give access).
  const byEmail = await db.user.findUnique({ where: { email }, select: { id: true, googleSub: true, lockedAt: true, signUpMethod: true } });
  if (byEmail?.lockedAt) return fail(ACCOUNT_LOCKED);
  if (byEmail) {
    if (!byEmail.googleSub) {
      const claim = byEmail.signUpMethod === "ADMIN" ? { signUpMethod: "GOOGLE" as const, accessInstagram: null } : {};
      await db.user.update({ where: { id: byEmail.id }, data: { googleSub: profile.sub, ...claim } });
    }
    return ok({ user: await loadUser(byEmail.id), isNew: false });
  }

  if (!(await signupsOpen())) return fail(SIGNUPS_CLOSED);
  const name = profile.name.trim().slice(0, DISPLAY_NAME_MAX);
  try {
    const userId = await createWithSuggestedUsername(
      { email, name, passwordHash: null, googleSub: profile.sub, method: "GOOGLE", ref },
      email.split("@")[0],
    );
    return ok({ user: await loadUser(userId), isNew: true });
  } catch (err) {
    // The same Google account finished signing up in another tab a moment ago.
    if (isUniqueViolation(err, "email") || isUniqueViolation(err, "googleSub")) {
      const existing = await db.user.findFirst({ where: { OR: [{ googleSub: profile.sub }, { email }] }, select: { id: true, lockedAt: true } });
      if (existing?.lockedAt) return fail(ACCOUNT_LOCKED);
      if (existing) return ok({ user: await loadUser(existing.id), isNew: false });
    }
    throw err;
  }
}

/**
 * The identity is the first shared account already connected to Linkee (its owner logs in), else a
 * page an admin gave to one of the shared accounts (Give access), else the first shared account (a new
 * Linkee account with its username, name, bio and photo). The other shared accounts are connected too
 * while the plan allows.
 */
async function signInWithInstagram(accounts: InstagramLogin[], ref: string | null | undefined): Promise<SignInResult> {
  if (!accounts.length) return fail("Instagram didn't share an account.");
  const linked = await db.socialAccount.findMany({
    where: { provider: "INSTAGRAM", providerAccountId: { in: accounts.map((a) => a.igUserId) } },
    select: { id: true, userId: true, providerAccountId: true, user: { select: { lockedAt: true } } },
  });
  const ig = accounts.find((a) => linked.some((l) => l.providerAccountId === a.igUserId)) ?? accounts[0];
  const handle = normalizeHandle(ig.username);
  if (!ig.igUserId || !handle) return fail("Instagram didn't share an account.");
  const others = accounts.filter((a) => a.igUserId !== ig.igUserId);

  const match = linked.find((l) => l.providerAccountId === ig.igUserId);
  if (match) {
    if (match.user.lockedAt) return fail(ACCOUNT_LOCKED);
    // A fresh token: the connection works again even if it was waiting for Reconnect.
    await db.socialAccount.update({ where: { id: match.id }, data: instagramAccountFields(ig) });
    return ok({ user: await loadUser(match.userId), isNew: false, socialAccountIds: [match.id, ...(await connectOthers(match.userId, others))] });
  }

  const claimed = await claimWithInstagram(accounts);
  if (claimed) return claimed;

  if (!(await signupsOpen())) return fail(SIGNUPS_CLOSED);
  const name = (ig.name ?? "").trim().slice(0, DISPLAY_NAME_MAX) || handle;
  let socialAccountId = "";
  let userId: string;
  try {
    userId = await createWithSuggestedUsername({ email: null, name, passwordHash: null, method: "INSTAGRAM", ref }, handle, async (tx, newUserId) => {
      await tx.bioPage.update({ where: { userId: newUserId }, data: { bio: ig.bio.trim().slice(0, BIO_MAX) } });
      const account = await tx.socialAccount.create({
        data: { userId: newUserId, provider: "INSTAGRAM", providerAccountId: ig.igUserId, ...instagramAccountFields(ig) },
        select: { id: true },
      });
      socialAccountId = account.id;
    });
  } catch (err) {
    // The same Instagram account finished signing up in another tab a moment ago.
    if (isUniqueViolation(err, "providerAccountId")) {
      const existing = await existingInstagramLogin(ig.igUserId);
      if (existing) return existing;
    }
    throw err;
  }

  await importInstagramPhoto(userId, ig.profilePictureUrl);
  return ok({ user: await loadUser(userId), isNew: true, socialAccountIds: [socialAccountId, ...(await connectOthers(userId, others))] });
}

/**
 * Give access by Instagram: a page an admin made for one of these accounts' @handles, still without a
 * login, gets that Instagram account connected and becomes theirs. Null when no page waits for them.
 */
async function claimWithInstagram(accounts: InstagramLogin[]): Promise<SignInResult | null> {
  const handles = accounts.filter((a) => a.igUserId).map((a) => normalizeHandle(a.username)).filter(Boolean);
  if (!handles.length) return null;
  const waiting = await db.user.findMany({
    where: { accessInstagram: { in: handles }, passwordHash: null, googleSub: null, socialAccounts: { none: { provider: "INSTAGRAM" } } },
    select: { id: true, plan: true, lockedAt: true, accessInstagram: true },
  });
  const ig = accounts.find((a) => a.igUserId && waiting.some((w) => w.accessInstagram === normalizeHandle(a.username)));
  const user = ig && waiting.find((w) => w.accessInstagram === normalizeHandle(ig.username));
  if (!ig || !user) return null;
  if (user.lockedAt) return fail(ACCOUNT_LOCKED);
  if ((await db.socialAccount.count({ where: { userId: user.id } })) >= (await connectionLimit({ plan: user.plan }))) {
    return fail(await connectionLimitMessage(user.plan));
  }

  let socialAccountId: string;
  try {
    socialAccountId = await db.$transaction(async (tx) => {
      const account = await tx.socialAccount.create({
        data: { userId: user.id, provider: "INSTAGRAM", providerAccountId: ig.igUserId, ...instagramAccountFields(ig) },
        select: { id: true },
      });
      await tx.user.update({ where: { id: user.id }, data: { accessInstagram: null, signUpMethod: "INSTAGRAM" } });
      return account.id;
    });
  } catch (err) {
    // The same Instagram account finished signing in in another tab a moment ago.
    if (isUniqueViolation(err, "providerAccountId")) {
      const existing = await existingInstagramLogin(ig.igUserId);
      if (existing) return existing;
    }
    throw err;
  }
  const others = accounts.filter((a) => a.igUserId !== ig.igUserId);
  return ok({ user: await loadUser(user.id), isNew: false, socialAccountIds: [socialAccountId, ...(await connectOthers(user.id, others))] });
}

/** Logs in the owner of an Instagram account connected a moment ago (sign-in raced in another tab). */
async function existingInstagramLogin(igUserId: string): Promise<SignInResult | null> {
  const existing = await db.socialAccount.findUnique({
    where: { provider_providerAccountId: { provider: "INSTAGRAM", providerAccountId: igUserId } },
    select: { id: true, userId: true, user: { select: { lockedAt: true } } },
  });
  if (!existing) return null;
  if (existing.user.lockedAt) return fail(ACCOUNT_LOCKED);
  return ok({ user: await loadUser(existing.userId), isNew: false, socialAccountIds: [existing.id] });
}

/** Connects the other accounts of a sign-in; best effort (some may belong to someone else or exceed the plan). */
async function connectOthers(userId: string, others: InstagramLogin[]): Promise<string[]> {
  if (!others.length) return [];
  const saved = await saveInstagramConnections(userId, others);
  if (!saved.ok) console.info(`[accounts] other Instagram accounts not connected for ${userId}: ${saved.error}`);
  return saved.ok ? saved.data.ids : [];
}

/**
 * Instagram photo URLs are signed CDN links that expire, so the new page keeps its own copy
 * (a MediaAsset, like an uploaded photo). Best effort: the page falls back to initials.
 */
async function importInstagramPhoto(userId: string, url: string | null): Promise<void> {
  if (!url || !/^https:\/\//i.test(url)) return;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!res.ok || !res.body) return;
    const asset = await saveUpload({
      userId,
      plan: "FREE",
      contentType: res.headers.get("content-type") ?? "image/jpeg",
      body: res.body,
      originalName: "instagram-profile.jpg",
    });
    await db.bioPage.update({ where: { userId }, data: { avatarUrl: `/media/${asset.storageKey}`, avatarMediaId: asset.id } });
  } catch (err) {
    console.warn(`[accounts] couldn't import the Instagram photo for ${userId}: ${err instanceof Error ? err.message : err}`);
  }
}

// ───────────────────────────── Onboarding ─────────────────────────────

export interface OnboardingInput {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string | null;
  theme: Theme;
}

const MEDIA_PREFIX = "/media/";

/**
 * The photo to keep: an upload of this user (`/media/<key>`, tracked by `avatarMediaId`), an https
 * image (the Instagram photo), or none. `undefined` when the value can't be used.
 */
async function resolveAvatar(userId: string, avatarUrl: string | null): Promise<{ avatarUrl: string | null; avatarMediaId: string | null } | undefined> {
  if (!avatarUrl) return { avatarUrl: null, avatarMediaId: null };
  if (avatarUrl.startsWith(MEDIA_PREFIX)) {
    const asset = await db.mediaAsset.findFirst({
      where: { storageKey: avatarUrl.slice(MEDIA_PREFIX.length), userId, kind: "IMAGE" },
      select: { id: true },
    });
    return asset ? { avatarUrl, avatarMediaId: asset.id } : undefined;
  }
  if (/^https:\/\/\S+$/i.test(avatarUrl) && avatarUrl.length <= 2048) return { avatarUrl, avatarMediaId: null };
  return undefined;
}

/** Writes the live page as entered, drops any draft, marks onboarding done (welcome notice on). */
async function applyOnboarding(
  userId: string,
  input: OnboardingInput,
  username: string,
  avatar: { avatarUrl: string | null; avatarMediaId: string | null } | undefined,
): Promise<void> {
  const displayName = input.displayName.trim().slice(0, DISPLAY_NAME_MAX);
  const theme = themeSchema.safeParse(input.theme);
  await db.$transaction([
    db.bioPage.update({
      where: { userId },
      data: {
        slug: username,
        displayName,
        bio: input.bio.trim().slice(0, BIO_MAX),
        ...(avatar ?? {}),
        ...(theme.success ? { theme: theme.data as unknown as Prisma.InputJsonValue } : {}),
        draft: Prisma.DbNull,
        draftAt: null,
      },
    }),
    db.user.update({
      where: { id: userId },
      data: { ...(displayName ? { name: displayName } : {}), onboardedAt: new Date(), showWelcome: true },
    }),
  ]);
}

/** "Create my page": everything is checked; the page goes live as entered. */
export async function finishOnboarding(userId: string, input: OnboardingInput): Promise<Result<{ username: string }>> {
  const username = normalizeUsername(input.username);
  const err = await usernameError(username, userId);
  if (err) return fail(err, { username: err });
  const avatar = await resolveAvatar(userId, input.avatarUrl);
  if (!avatar) return fail("Add your photo again");
  try {
    await applyOnboarding(userId, input, username, avatar);
  } catch (e) {
    if (!isUniqueViolation(e, "slug")) throw e;
    const taken = `linkee.bio/${username} is taken`;
    return fail(taken, { username: taken });
  }
  return ok({ username });
}

/**
 * "Skip for now": keeps what's filled in. An unusable username keeps the one picked at sign up,
 * an unusable photo the current one. Without `input`, only marks onboarding as done.
 */
export async function skipOnboarding(userId: string, input?: OnboardingInput): Promise<Result> {
  const page = await db.bioPage.findUnique({ where: { userId }, select: { slug: true } });
  if (!page) return fail("Account not found");
  if (!input) {
    await db.user.update({ where: { id: userId }, data: { onboardedAt: new Date(), showWelcome: true } });
    return ok(null);
  }
  const wanted = normalizeUsername(input.username);
  const username = (await usernameError(wanted, userId)) ? page.slug : wanted;
  const avatar = await resolveAvatar(userId, input.avatarUrl);
  try {
    await applyOnboarding(userId, input, username, avatar);
  } catch (e) {
    if (!isUniqueViolation(e, "slug")) throw e;
    await applyOnboarding(userId, input, page.slug, avatar);
  }
  return ok(null);
}

/** My Page's welcome notice was closed. */
export async function dismissWelcome(userId: string): Promise<Result> {
  await db.user.update({ where: { id: userId }, data: { showWelcome: false } });
  return ok(null);
}

// ───────────────────────────── Settings › Account ─────────────────────────────

export async function changeUsername(userId: string, raw: string): Promise<Result<{ username: string }>> {
  const username = normalizeUsername(raw);
  const err = await usernameError(username, userId);
  if (err) return fail(err, { username: err });
  try {
    const { count } = await db.bioPage.updateMany({ where: { userId }, data: { slug: username } });
    if (!count) return fail("Page not found");
  } catch (e) {
    if (!isUniqueViolation(e, "slug")) throw e;
    const taken = `linkee.bio/${username} is taken`;
    return fail(taken, { username: taken });
  }
  return ok({ username });
}

export async function setPagePublic(userId: string, isPublic: boolean): Promise<Result> {
  const { count } = await db.bioPage.updateMany({ where: { userId }, data: { isPublic } });
  return count ? ok(null) : fail("Page not found");
}
