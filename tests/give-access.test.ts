import { beforeEach, describe, expect, it, vi } from "vitest";

/** Give access (Admin › Users) and claiming the page; the database and its neighbours are faked. */

const { db, session } = vi.hoisted(() => {
  const fn = () => vi.fn();
  const db = {
    user: { findUnique: fn(), findUniqueOrThrow: fn(), findMany: fn(), update: fn(), create: fn() },
    socialAccount: { findMany: fn(), findFirst: fn(), findUnique: fn(), count: fn(), create: fn(), update: fn() },
    bioPage: { findUnique: fn() },
    session: { findUnique: fn() },
    $transaction: fn(),
  };
  return { db, session: { token: "tok" as string | null } };
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/generated/prisma/client", () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
}));
vi.mock("@/lib/env", () => ({
  env: {},
  isAiConfigured: () => false,
  isGoogleConfigured: () => true,
  isInstagramConfigured: () => true,
}));
vi.mock("@/lib/password", () => ({ hashPassword: async (p: string) => `hash:${p}`, verifyPassword: async () => false }));
vi.mock("@/lib/media", () => ({ saveUpload: vi.fn() }));
vi.mock("@/lib/jobs", () => ({ isWorkerHealthy: vi.fn() }));
vi.mock("@/lib/crypto", () => ({ sha256: (s: string) => `sha:${s}`, randomToken: () => "tok" }));
vi.mock("@/lib/flash", () => ({ setFlash: vi.fn() }));
vi.mock("@/lib/data/comments", () => ({ countWaiting: vi.fn() }));
vi.mock("@/lib/data/pages", () => ({ createPageForUser: vi.fn() }));
vi.mock("@/lib/data/settings", () => ({ getAppSettings: async () => ({ signupsOpen: true }) }));
vi.mock("@/lib/data/connections", () => ({
  connectionLimit: async () => 3,
  connectionLimitMessage: async () => "Connection limit reached",
  instagramAccountFields: (ig: { username: string }) => ({ username: ig.username }),
  saveInstagramConnections: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (session.token ? { value: session.token } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

import { ACCOUNT_LOCKED, signInWithProvider, signUpWithEmail, type InstagramLogin } from "@/lib/data/accounts";
import { EMAIL_TAKEN, giveAccess, INSTAGRAM_TAKEN } from "@/lib/data/admin";
import { pageOwnerFor, requirePageOwner } from "@/lib/data/session";
import type { User } from "@/lib/data/types";

/** A `USER_SELECT` row. */
const userRow = (over: Record<string, unknown> = {}) => ({
  id: "u1",
  email: null,
  name: "Client",
  plan: "FREE",
  signUpMethod: "ADMIN",
  onboardedAt: new Date("2026-12-01"),
  showWelcome: false,
  isAdmin: false,
  createdAt: new Date("2026-12-01"),
  referredBy: null,
  ...over,
});

/** `findUnique` answering by the first key of `where`. */
const byWhere = (answers: Record<string, unknown>) => async ({ where }: { where: Record<string, unknown> }) => answers[Object.keys(where)[0]] ?? null;

const noLogin = { passwordHash: null, googleSub: null, socialAccounts: [] };

const igLogin = (username: string): InstagramLogin => ({
  igUserId: `ig-${username}`,
  username,
  name: null,
  bio: "",
  profilePictureUrl: null,
  scopes: [],
  accessToken: "token",
  tokenExpiresAt: null,
  statusMessage: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const model of [db.user, db.socialAccount, db.bioPage, db.session]) for (const f of Object.values(model)) f.mockReset();
  db.$transaction.mockReset().mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : Promise.all(arg as unknown[])));
  db.user.findUniqueOrThrow.mockImplementation(async ({ where }: { where: { id: string } }) => userRow({ id: where.id }));
  db.user.findMany.mockResolvedValue([]);
  db.socialAccount.findMany.mockResolvedValue([]);
  db.socialAccount.count.mockResolvedValue(0);
  session.token = "tok";
});

describe("claiming with Google", () => {
  it("logs the client in to the page given to their Google email", async () => {
    db.user.findUnique.mockImplementation(byWhere({ email: { id: "u1", googleSub: null, lockedAt: null, signUpMethod: "ADMIN" } }));
    const r = await signInWithProvider("GOOGLE", { sub: "g-1", email: "Client@Gmail.com", name: "Client" });
    expect(r).toMatchObject({ ok: true, data: { isNew: false, user: { id: "u1" } } });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { googleSub: "g-1", signUpMethod: "GOOGLE", accessInstagram: null },
    });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("keeps a locked page locked", async () => {
    db.user.findUnique.mockImplementation(byWhere({ email: { id: "u1", googleSub: null, lockedAt: new Date(), signUpMethod: "ADMIN" } }));
    expect(await signInWithProvider("GOOGLE", { sub: "g-1", email: "client@gmail.com", name: "Client" })).toEqual({ ok: false, error: ACCOUNT_LOCKED });
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

describe("claiming with Instagram", () => {
  it("connects the Instagram account to the page given to its @handle", async () => {
    db.user.findMany.mockResolvedValue([{ id: "u2", plan: "FREE", lockedAt: null, accessInstagram: "maya.makes" }]);
    db.socialAccount.create.mockResolvedValue({ id: "s1" });
    const r = await signInWithProvider("INSTAGRAM", [igLogin("Maya.Makes")]);
    expect(r).toMatchObject({ ok: true, data: { isNew: false, user: { id: "u2" }, socialAccountIds: ["s1"] } });
    expect(db.user.findMany.mock.calls[0][0].where.accessInstagram).toEqual({ in: ["maya.makes"] });
    expect(db.socialAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: "u2", provider: "INSTAGRAM", providerAccountId: "ig-Maya.Makes" }) }),
    );
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: "u2" }, data: { accessInstagram: null, signUpMethod: "INSTAGRAM" } });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("keeps a locked page locked", async () => {
    db.user.findMany.mockResolvedValue([{ id: "u2", plan: "FREE", lockedAt: new Date(), accessInstagram: "maya.makes" }]);
    expect(await signInWithProvider("INSTAGRAM", [igLogin("maya.makes")])).toEqual({ ok: false, error: ACCOUNT_LOCKED });
    expect(db.socialAccount.create).not.toHaveBeenCalled();
  });
});

describe("email sign-up", () => {
  it("can't claim a page given to that email", async () => {
    db.bioPage.findUnique.mockResolvedValue(null);
    db.user.findUnique.mockImplementation(byWhere({ email: { id: "u1" } }));
    const r = await signUpWithEmail({ username: "someone", name: "Someone", email: "client@gmail.com", password: "long-enough" });
    expect(r).toMatchObject({ ok: false, error: "EMAIL_EXISTS" });
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.user.create).not.toHaveBeenCalled();
  });
});

describe("giveAccess", () => {
  it("gives an email and clears a previous @handle", async () => {
    db.user.findUnique.mockImplementation(byWhere({ id: noLogin }));
    expect(await giveAccess("u1", " Client@Gmail.com ")).toEqual({ ok: true, data: { access: "client@gmail.com" } });
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { email: "client@gmail.com", accessInstagram: null } });
  });

  it("gives an @handle and clears a previous email", async () => {
    db.user.findUnique.mockImplementation(byWhere({ id: noLogin }));
    expect(await giveAccess("u1", "@Maya.Makes")).toEqual({ ok: true, data: { access: "@maya.makes" } });
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { email: null, accessInstagram: "maya.makes" } });
  });

  it("refuses an email another account has", async () => {
    db.user.findUnique.mockImplementation(byWhere({ id: noLogin, email: { id: "other" } }));
    expect(await giveAccess("u1", "taken@gmail.com")).toMatchObject({ ok: false, error: EMAIL_TAKEN });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("refuses an @handle connected to an account or given to another page", async () => {
    db.user.findUnique.mockImplementation(byWhere({ id: noLogin }));
    db.socialAccount.findFirst.mockResolvedValue({ id: "s9" });
    expect(await giveAccess("u1", "@maya.makes")).toMatchObject({ ok: false, error: INSTAGRAM_TAKEN });

    db.socialAccount.findFirst.mockResolvedValue(null);
    db.user.findUnique.mockImplementation(byWhere({ id: noLogin, accessInstagram: { id: "other" } }));
    expect(await giveAccess("u1", "maya.makes")).toMatchObject({ ok: false, error: INSTAGRAM_TAKEN });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("only works while nobody can log in to the account", async () => {
    db.user.findUnique.mockImplementation(byWhere({ id: { ...noLogin, googleSub: "g-1" } }));
    expect(await giveAccess("u1", "client@gmail.com")).toMatchObject({ ok: false });
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

describe("requirePageOwner", () => {
  const signedIn = (over: Record<string, unknown>) =>
    db.session.findUnique.mockResolvedValue({ expiresAt: new Date(Date.now() + 60_000), user: { ...userRow(over), lockedAt: null } });

  it("lets a user edit only their own page", async () => {
    signedIn({ id: "me", signUpMethod: "EMAIL" });
    await expect(requirePageOwner()).resolves.toEqual({ id: "me", plan: "FREE" });
    await expect(requirePageOwner("me")).resolves.toEqual({ id: "me", plan: "FREE" });
    await expect(requirePageOwner("someone-else")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("lets an admin edit another account's page", async () => {
    signedIn({ id: "admin", isAdmin: true, signUpMethod: "EMAIL" });
    db.user.findUnique.mockResolvedValue({ id: "client", plan: "PRO" });
    await expect(requirePageOwner("client")).resolves.toEqual({ id: "client", plan: "PRO" });
  });

  it("gives media uploads the same answer (null instead of a 404)", async () => {
    const user = { id: "me", plan: "FREE", isAdmin: false } as User;
    expect(await pageOwnerFor(user, "someone-else")).toBeNull();
    expect(await pageOwnerFor(user, null)).toEqual({ id: "me", plan: "FREE" });
  });
});
