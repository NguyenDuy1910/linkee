import "server-only";
import { DISPLAY_NAME_MAX } from "@/lib/bio";
import { db } from "@/lib/db";
import { env, isAiConfigured, isGoogleConfigured, isInstagramConfigured } from "@/lib/env";
import type { JobStatus, Prisma } from "@/lib/generated/prisma/client";
import { isWorkerHealthy } from "@/lib/jobs";
import { fail, iso, isoOrNull, ok } from "@/lib/data/access";
import { normalizeUsername, parseAccess } from "@/lib/data/account-rules";
import { isUniqueViolation, usernameError } from "@/lib/data/accounts";
import { createPageForUser } from "@/lib/data/pages";
import type { Plan, Provider, Result, User } from "@/lib/data/types";

/**
 * Admin area reads and mutations. No auth in here: every caller (app/admin pages, app/actions/admin.ts)
 * calls `requireAdmin()` first. Returns plain JSON shapes; never secret values.
 */

const DAY_MS = 86_400_000;
export const ADMIN_PAGE_SIZE = 25;

const startOfUtcDay = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS);
const pageIndex = (page: number) => (Number.isFinite(page) && page > 1 ? Math.floor(page) : 1);

// ───────────────────────────── Shapes ─────────────────────────────

export type IgStatus = "NONE" | "ACTIVE" | "NEEDS_RECONNECT";
export type UserFilter = "all" | "pro" | "free" | "admins" | "locked";
export const USER_FILTERS: readonly UserFilter[] = ["all", "pro", "free", "admins", "locked"];
export const JOB_STATUSES: readonly JobStatus[] = ["FAILED", "PENDING", "RUNNING", "DONE"];
export type { JobStatus };

export interface AdminUserRow {
  id: string;
  name: string;
  /** BioPage slug; null before onboarding picked one. */
  username: string | null;
  email: string | null;
  avatarUrl: string | null;
  plan: Plan;
  isAdmin: boolean;
  locked: boolean;
  signUpMethod: User["signUpMethod"];
  createdAt: string;
  /** Newest session start; null when no session is left. */
  lastSignInAt: string | null;
  instagram: IgStatus;
  /** Has a way to log in (password, Google or a connected Instagram account). False → Give access. */
  hasLogin: boolean;
  /** Without a login: the email or "@handle" given access ("Access given"); null when none yet. */
  accessGiven: string | null;
}

export interface AdminConnection {
  id: string;
  provider: Provider;
  /** "@handle" for Instagram, Page name for Facebook. */
  name: string;
  status: "ACTIVE" | "NEEDS_RECONNECT";
  statusMessage: string | null;
  connectedAt: string;
}

export interface AdminUserDetail extends AdminUserRow {
  onboarded: boolean;
  lockedAt: string | null;
  referredBy: string | null;
  referrals: number;
  connections: AdminConnection[];
  usage: {
    aiDraftsToday: number;
    aiDrafts7d: number;
    autoRepliesToday: number;
    autoReplies7d: number;
    comments7d: number;
    postsPublished: number;
  };
  activeSessions: number;
  /** Relative public page path ("/<username>"), null without a page. */
  pageUrl: string | null;
}

export interface AdminJob {
  id: string;
  type: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  /** Compact JSON of the payload (ids, counts), clipped. */
  payload: string;
  runAt: string;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export interface AdminOverview {
  users: { total: number; new7d: number; pro: number; admins: number; locked: number };
  connections: { igActive: number; igReconnect: number; facebook: number };
  commentsToday: number;
  aiDraftsToday: number;
  autoRepliesToday: number;
  /** Prompt + completion tokens (OpenAI reports no price per request). */
  aiTokens7d: number;
  jobs: { failed24h: number; pending: number };
  worker: { enabled: boolean; healthy: boolean; lastSeenAt: string | null };
  newestUsers: AdminUserRow[];
  failedJobs: AdminJob[];
}

// ───────────────────────────── Users ─────────────────────────────

const USER_ROW_SELECT = {
  id: true,
  name: true,
  email: true,
  plan: true,
  isAdmin: true,
  lockedAt: true,
  signUpMethod: true,
  createdAt: true,
  passwordHash: true,
  googleSub: true,
  accessInstagram: true,
  bioPage: { select: { slug: true, displayName: true, avatarUrl: true } },
  sessions: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
  socialAccounts: { where: { provider: "INSTAGRAM" }, select: { status: true }, orderBy: { createdAt: "asc" }, take: 1 },
} satisfies Prisma.UserSelect;

type UserRowDb = Prisma.UserGetPayload<{ select: typeof USER_ROW_SELECT }>;

/** No password, no Google account and no Instagram account connected: nobody can log in yet. */
const hasLogin = (u: { passwordHash: string | null; googleSub: string | null; socialAccounts: unknown[] }) =>
  u.passwordHash !== null || u.googleSub !== null || u.socialAccounts.length > 0;

function toRow(u: UserRowDb): AdminUserRow {
  const login = hasLogin(u);
  return {
    id: u.id,
    name: u.name || u.bioPage?.displayName || u.bioPage?.slug || u.email || "Unnamed",
    username: u.bioPage?.slug ?? null,
    email: u.email,
    avatarUrl: u.bioPage?.avatarUrl ?? null,
    plan: u.plan,
    isAdmin: u.isAdmin,
    locked: u.lockedAt !== null,
    signUpMethod: u.signUpMethod,
    createdAt: iso(u.createdAt),
    lastSignInAt: isoOrNull(u.sessions[0]?.createdAt),
    instagram: u.socialAccounts[0]?.status ?? "NONE",
    hasLogin: login,
    accessGiven: login ? null : (u.email ?? (u.accessInstagram ? `@${u.accessInstagram}` : null)),
  };
}

const FILTER_WHERE: Record<UserFilter, Prisma.UserWhereInput> = {
  all: {},
  pro: { plan: "PRO" },
  free: { plan: "FREE" },
  admins: { isAdmin: true },
  locked: { lockedAt: { not: null } },
};

function searchWhere(q: string): Prisma.UserWhereInput {
  const term = q.trim().replace(/^@/, "");
  if (!term) return {};
  const contains = { contains: term, mode: "insensitive" as const };
  return { OR: [{ name: contains }, { email: contains }, { bioPage: { slug: contains } }, { bioPage: { displayName: contains } }] };
}

export async function listUsers({ q = "", filter = "all", page = 1 }: { q?: string; filter?: UserFilter; page?: number }) {
  const search = searchWhere(q);
  const current = pageIndex(page);
  const [rows, ...counts] = await Promise.all([
    db.user.findMany({
      where: { AND: [search, FILTER_WHERE[filter]] },
      select: USER_ROW_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (current - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
    ...USER_FILTERS.map((f) => db.user.count({ where: { AND: [search, FILTER_WHERE[f]] } })),
  ]);
  const countBy = Object.fromEntries(USER_FILTERS.map((f, i) => [f, counts[i]])) as Record<UserFilter, number>;
  return { users: rows.map(toRow), counts: countBy, total: countBy[filter], page: current, pageSize: ADMIN_PAGE_SIZE };
}

export async function getUserDetail(id: string): Promise<AdminUserDetail | null> {
  const u = await db.user.findUnique({
    where: { id },
    select: {
      ...USER_ROW_SELECT,
      onboardedAt: true,
      referredBy: { select: { bioPage: { select: { slug: true } } } },
      _count: { select: { referrals: true } },
    },
  });
  if (!u) return null;
  const today = startOfUtcDay();
  const week = daysAgo(7);
  const ai = (purpose: "SUGGESTION" | "AUTO_REPLY", since: Date) =>
    db.aiUsage.count({ where: { userId: id, purpose, success: true, createdAt: { gte: since } } });
  const [accounts, aiDraftsToday, aiDrafts7d, autoRepliesToday, autoReplies7d, comments7d, postsPublished, activeSessions] =
    await Promise.all([
      db.socialAccount.findMany({
        where: { userId: id },
        select: { id: true, provider: true, username: true, displayName: true, status: true, statusMessage: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      ai("SUGGESTION", today),
      ai("SUGGESTION", week),
      ai("AUTO_REPLY", today),
      ai("AUTO_REPLY", week),
      db.instagramComment.count({ where: { socialAccount: { userId: id }, commentedAt: { gte: week } } }),
      db.post.count({ where: { userId: id, targets: { some: { status: "PUBLISHED" } } } }),
      db.session.count({ where: { userId: id, expiresAt: { gt: new Date() } } }),
    ]);
  const row = toRow(u);
  return {
    ...row,
    onboarded: u.onboardedAt !== null,
    lockedAt: isoOrNull(u.lockedAt),
    referredBy: u.referredBy?.bioPage?.slug ?? null,
    referrals: u._count.referrals,
    connections: accounts.map((a) => ({
      id: a.id,
      provider: a.provider,
      name: a.provider === "INSTAGRAM" && a.username ? `@${a.username}` : a.displayName,
      status: a.status,
      statusMessage: a.statusMessage,
      connectedAt: iso(a.createdAt),
    })),
    usage: { aiDraftsToday, aiDrafts7d, autoRepliesToday, autoReplies7d, comments7d, postsPublished },
    activeSessions,
    pageUrl: row.username ? `/${row.username}` : null,
  };
}

async function exists(id: string): Promise<boolean> {
  return (await db.user.count({ where: { id } })) > 0;
}

export async function setPlan(id: string, plan: Plan): Promise<Result> {
  if (plan !== "FREE" && plan !== "PRO") return fail("Unknown plan.");
  if (!(await exists(id))) return fail("This account doesn't exist any more.");
  await db.user.update({ where: { id }, data: { plan } });
  return ok(null);
}

export async function setAdmin(id: string, on: boolean, actorId: string): Promise<Result> {
  if (!on && id === actorId) return fail("You can't remove your own admin role.");
  if (!(await exists(id))) return fail("This account doesn't exist any more.");
  await db.user.update({ where: { id }, data: { isAdmin: on } });
  return ok(null);
}

/** Locks the account and ends every session (the user is signed out everywhere at once). */
export async function lockUser(id: string, actorId: string): Promise<Result> {
  if (id === actorId) return fail("You can't lock your own account.");
  if (!(await exists(id))) return fail("This account doesn't exist any more.");
  await db.$transaction([
    db.user.updateMany({ where: { id, lockedAt: null }, data: { lockedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
  return ok(null);
}

export async function unlockUser(id: string): Promise<Result> {
  if (!(await exists(id))) return fail("This account doesn't exist any more.");
  await db.user.update({ where: { id }, data: { lockedAt: null } });
  return ok(null);
}

/** Signs the user out on every device. Returns how many sessions ended. */
export async function endSessions(id: string, actorId: string): Promise<Result<{ ended: number }>> {
  if (id === actorId) return fail("Use Log out to sign yourself out.");
  const { count } = await db.session.deleteMany({ where: { userId: id } });
  return ok({ ended: count });
}

// ───────────────────────────── New page / Give access ─────────────────────────────

export const EMAIL_TAKEN = "This email already has a Linkee account";
export const INSTAGRAM_TAKEN = "This Instagram account is already on Linkee";

/**
 * New page: an account nobody can log in to yet (no email, password, Google or Instagram), with its
 * page at linkee.bio/<username>, already set up (public, onboarding done). Give access hands it over.
 */
export async function createPage(input: { name: string; username: string }): Promise<Result<{ id: string }>> {
  const name = input.name.trim();
  const username = normalizeUsername(input.username);
  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = "Add a name";
  else if (name.length > DISPLAY_NAME_MAX) fieldErrors.name = `Keep the name under ${DISPLAY_NAME_MAX} characters`;
  const uErr = await usernameError(username);
  if (uErr) fieldErrors.username = uErr;
  if (Object.keys(fieldErrors).length) return fail("Check the highlighted fields", fieldErrors);

  try {
    const id = await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name, signUpMethod: "ADMIN", onboardedAt: new Date() }, select: { id: true } });
      await createPageForUser(tx, user.id, username, name);
      return user.id;
    });
    return ok({ id });
  } catch (err) {
    if (isUniqueViolation(err, "slug")) return fail("Check the highlighted fields", { username: `linkee.bio/${username} is taken` });
    throw err;
  }
}

/**
 * Give access: the Google email (`User.email`) or Instagram @handle (`User.accessInstagram`) that can
 * claim this account by logging in with it. Only while nobody can log in yet; a new value replaces the
 * previous one. Returns the value as shown ("name@gmail.com" / "@handle").
 */
export async function giveAccess(id: string, raw: string): Promise<Result<{ access: string }>> {
  const target = parseAccess(raw);
  if ("error" in target) return fail(target.error, { access: target.error });
  const user = await db.user.findUnique({
    where: { id },
    select: { passwordHash: true, googleSub: true, socialAccounts: { where: { provider: "INSTAGRAM" }, select: { id: true }, take: 1 } },
  });
  if (!user) return fail("This account doesn't exist any more.");
  if (hasLogin(user)) return fail("This account can log in already.");

  const taken = "email" in target ? EMAIL_TAKEN : INSTAGRAM_TAKEN;
  if ("email" in target) {
    const holder = await db.user.findUnique({ where: { email: target.email }, select: { id: true } });
    if (holder && holder.id !== id) return fail(taken, { access: taken });
  } else {
    const [connected, holder] = await Promise.all([
      db.socialAccount.findFirst({ where: { provider: "INSTAGRAM", username: { equals: target.instagram, mode: "insensitive" } }, select: { id: true } }),
      db.user.findUnique({ where: { accessInstagram: target.instagram }, select: { id: true } }),
    ]);
    if (connected || (holder && holder.id !== id)) return fail(taken, { access: taken });
  }

  try {
    await db.user.update({
      where: { id },
      data: "email" in target ? { email: target.email, accessInstagram: null } : { email: null, accessInstagram: target.instagram },
    });
  } catch (err) {
    // Taken a moment ago by a sign-up or another Give access.
    if (isUniqueViolation(err, "email") || isUniqueViolation(err, "accessInstagram")) return fail(taken, { access: taken });
    throw err;
  }
  return ok({ access: "email" in target ? target.email : `@${target.instagram}` });
}

// ───────────────────────────── Jobs ─────────────────────────────

const JOB_SELECT = {
  id: true,
  type: true,
  status: true,
  attempts: true,
  maxAttempts: true,
  lastError: true,
  payload: true,
  runAt: true,
  createdAt: true,
  updatedAt: true,
  finishedAt: true,
} satisfies Prisma.JobSelect;

function toJob(j: Prisma.JobGetPayload<{ select: typeof JOB_SELECT }>): AdminJob {
  const payload = JSON.stringify(j.payload ?? null);
  return {
    id: j.id,
    type: j.type,
    status: j.status,
    attempts: j.attempts,
    maxAttempts: j.maxAttempts,
    lastError: j.lastError,
    payload: payload.length > 400 ? `${payload.slice(0, 400)}…` : payload,
    runAt: iso(j.runAt),
    createdAt: iso(j.createdAt),
    updatedAt: iso(j.updatedAt),
    finishedAt: isoOrNull(j.finishedAt),
  };
}

const JOB_ORDER: Record<JobStatus, Prisma.JobOrderByWithRelationInput[]> = {
  FAILED: [{ updatedAt: "desc" }],
  PENDING: [{ runAt: "asc" }],
  RUNNING: [{ updatedAt: "desc" }],
  DONE: [{ updatedAt: "desc" }],
};

export async function countJobs(): Promise<Record<JobStatus, number>> {
  const groups = await db.job.groupBy({ by: ["status"], _count: { _all: true } });
  const counts: Record<JobStatus, number> = { FAILED: 0, PENDING: 0, RUNNING: 0, DONE: 0 };
  for (const g of groups) counts[g.status] = g._count._all;
  return counts;
}

export async function listJobs({ status = "FAILED", page = 1 }: { status?: JobStatus; page?: number }) {
  const current = pageIndex(page);
  const [rows, counts] = await Promise.all([
    db.job.findMany({
      where: { status },
      select: JOB_SELECT,
      orderBy: [...JOB_ORDER[status], { id: "desc" }],
      skip: (current - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
    countJobs(),
  ]);
  return { jobs: rows.map(toJob), counts, total: counts[status], page: current, pageSize: ADMIN_PAGE_SIZE };
}

/** FAILED → PENDING with fresh attempts; `lastError` stays until the job runs again. */
export async function retryJob(id: string): Promise<Result> {
  const { count } = await db.job.updateMany({
    where: { id, status: "FAILED" },
    data: { status: "PENDING", runAt: new Date(), attempts: 0, lockedAt: null, finishedAt: null },
  });
  return count ? ok(null) : fail("This job isn't failed any more.");
}

export async function retryFailedJobs(): Promise<Result<{ retried: number }>> {
  const { count } = await db.job.updateMany({
    where: { status: "FAILED" },
    data: { status: "PENDING", runAt: new Date(), attempts: 0, lockedAt: null, finishedAt: null },
  });
  return ok({ retried: count });
}

// ───────────────────────────── Overview ─────────────────────────────

export async function getWorkerStatus(): Promise<AdminOverview["worker"]> {
  const [healthy, beat] = await Promise.all([
    isWorkerHealthy(),
    db.workerHeartbeat.findFirst({ orderBy: { seenAt: "desc" }, select: { seenAt: true } }),
  ]);
  return { enabled: env().WORKER_ENABLED, healthy, lastSeenAt: isoOrNull(beat?.seenAt) };
}

export async function getOverview(): Promise<AdminOverview> {
  const today = startOfUtcDay();
  const [
    total,
    new7d,
    pro,
    admins,
    locked,
    igActive,
    igReconnect,
    facebook,
    commentsToday,
    aiDraftsToday,
    autoRepliesToday,
    tokens,
    failed24h,
    pending,
    worker,
    newest,
    failedJobs,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: daysAgo(7) } } }),
    db.user.count({ where: { plan: "PRO" } }),
    db.user.count({ where: { isAdmin: true } }),
    db.user.count({ where: { lockedAt: { not: null } } }),
    db.socialAccount.count({ where: { provider: "INSTAGRAM", status: "ACTIVE" } }),
    db.socialAccount.count({ where: { provider: "INSTAGRAM", status: "NEEDS_RECONNECT" } }),
    db.socialAccount.count({ where: { provider: "FACEBOOK" } }),
    db.instagramComment.count({ where: { commentedAt: { gte: today } } }),
    db.aiUsage.count({ where: { purpose: "SUGGESTION", success: true, createdAt: { gte: today } } }),
    db.aiUsage.count({ where: { purpose: "AUTO_REPLY", success: true, createdAt: { gte: today } } }),
    db.aiUsage.aggregate({ where: { createdAt: { gte: daysAgo(7) } }, _sum: { promptTokens: true, completionTokens: true } }),
    db.job.count({ where: { status: "FAILED", updatedAt: { gte: daysAgo(1) } } }),
    db.job.count({ where: { status: "PENDING" } }),
    getWorkerStatus(),
    db.user.findMany({ select: USER_ROW_SELECT, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 5 }),
    db.job.findMany({ where: { status: "FAILED" }, select: JOB_SELECT, orderBy: [{ updatedAt: "desc" }], take: 5 }),
  ]);
  return {
    users: { total, new7d, pro, admins, locked },
    connections: { igActive, igReconnect, facebook },
    commentsToday,
    aiDraftsToday,
    autoRepliesToday,
    aiTokens7d: (tokens._sum.promptTokens ?? 0) + (tokens._sum.completionTokens ?? 0),
    jobs: { failed24h, pending },
    worker,
    newestUsers: newest.map(toRow),
    failedJobs: failedJobs.map(toJob),
  };
}

/** Failed jobs right now (nav badge). */
export async function countFailedJobs(): Promise<number> {
  return db.job.count({ where: { status: "FAILED" } });
}

// ───────────────────────────── Server config (read-only) ─────────────────────────────

export interface ConfigRow {
  label: string;
  /** null = informational (no ✓/✕). */
  ok: boolean | null;
  /** Non-secret detail (an id, a URL, a model name). */
  value: string | null;
}

/** Env-backed configuration, as status rows. Booleans and non-secret strings only. */
export function serverConfigStatus(): { rows: ConfigRow[]; openAiModel: string; aiConfigured: boolean } {
  const e = env();
  let storage = "Not set";
  try {
    const url = new URL(e.S3_ENDPOINT);
    storage = `${url.origin} · ${e.S3_BUCKET}`;
  } catch {
    storage = e.S3_BUCKET;
  }
  const set = (v: string | undefined) => Boolean(v);
  const rows: ConfigRow[] = [
    { label: "App URL", ok: null, value: e.APP_URL },
    { label: "OpenAI key", ok: isAiConfigured(), value: isAiConfigured() ? "Set" : "Not set" },
    { label: "Default AI model", ok: null, value: e.OPENAI_MODEL },
    { label: "Meta app ID", ok: set(e.META_APP_ID), value: e.META_APP_ID ?? "Not set" },
    { label: "Meta app secret", ok: set(e.META_APP_SECRET), value: set(e.META_APP_SECRET) ? "Set" : "Not set" },
    { label: "Instagram login", ok: isInstagramConfigured(), value: isInstagramConfigured() ? "Configured" : "Not configured" },
    { label: "Webhook verify token", ok: set(e.META_WEBHOOK_VERIFY_TOKEN), value: set(e.META_WEBHOOK_VERIFY_TOKEN) ? "Set" : "Not set" },
    { label: "Google sign-in", ok: isGoogleConfigured(), value: isGoogleConfigured() ? "Configured" : "Not configured" },
    { label: "Storage", ok: null, value: storage },
    { label: "Background worker", ok: e.WORKER_ENABLED, value: e.WORKER_ENABLED ? "Runs in this server" : "Off (WORKER_ENABLED=false)" },
  ];
  return { rows, openAiModel: e.OPENAI_MODEL, aiConfigured: isAiConfigured() };
}
