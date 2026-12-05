import "server-only";
import { fail, iso, ok } from "@/lib/data/access";
import type { InstagramLogin } from "@/lib/data/accounts";
import type { Connection, Plan, Provider, Result, User } from "@/lib/data/types";
import { encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import type { SocialAccount } from "@/lib/generated/prisma/client";
import { enqueueJob } from "@/lib/jobs";
import { getPlans } from "@/lib/data/settings";
import type { FacebookPage } from "@/lib/social/facebook";
import { subscribeToCommentWebhooks } from "@/lib/social/instagram";

/**
 * Connections: Instagram accounts (Instagram API with Unified Login) and Facebook Pages. Each
 * Instagram account and each Facebook Page is its own connection. Connecting happens in the OAuth
 * callbacks (`app/api/social/*`), which call the `save*` functions below once the provider handed
 * over the tokens.
 */

function toConnection(a: SocialAccount): Connection {
  const ig = a.provider === "INSTAGRAM";
  return {
    id: a.id,
    userId: a.userId,
    provider: a.provider,
    name: ig ? (a.username ?? a.displayName) : a.displayName,
    handle: ig ? (a.username ?? null) : null,
    avatarUrl: a.avatarUrl,
    status: a.status === "ACTIVE" ? "CONNECTED" : "NEEDS_RECONNECT",
    connectedAt: iso(a.createdAt),
  };
}

export async function listConnections(userId: string): Promise<Connection[]> {
  const accounts = await db.socialAccount.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  return accounts.map(toConnection);
}

/** How many connections the user's plan allows (Admin › Settings). */
export async function connectionLimit(user: Pick<User, "plan">): Promise<number> {
  return (await getPlans())[user.plan].maxSocialAccounts;
}

/** Same words as the "Connection limit reached" dialog. */
export async function connectionLimitMessage(plan: Plan): Promise<string> {
  const plans = await getPlans();
  const limit = plans[plan].maxSocialAccounts;
  return `Your ${plans[plan].label} plan includes up to ${limit} connections. Disconnect one${plan === "PRO" ? "" : `, or upgrade to Pro for up to ${plans.PRO.maxSocialAccounts}`}.`;
}

async function userPlan(userId: string): Promise<Plan> {
  return (await db.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true } })).plan;
}

/** New connections are picked in the New post draft right away (as if ticked there). */
async function addToPostDraft(userId: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const draft = await db.post.findFirst({
    where: { userId, status: "DRAFT", source: "LINKEE" },
    orderBy: { createdAt: "desc" },
    select: { id: true, draftDestinations: true },
  });
  if (draft) await db.post.update({ where: { id: draft.id }, data: { draftDestinations: [...new Set([...draft.draftDestinations, ...ids])] } });
}

/** Pulls recent posts and comments of a (re)connected Instagram account into Comments. */
export async function enqueueInstagramSync(socialAccountId: string): Promise<void> {
  await enqueueJob("instagram.sync", { socialAccountId }, { dedupeKey: `ig-sync:${socialAccountId}:${Date.now()}` });
}

/**
 * After an Instagram account got a fresh token: subscribe to comment webhooks (needs a Live app with
 * Advanced Access; without it Comments refreshes by syncing) and queue the first sync.
 */
export async function activateInstagram(socialAccountId: string, accessToken: string, canReadComments: boolean): Promise<void> {
  const { providerAccountId } = await db.socialAccount.findUniqueOrThrow({ where: { id: socialAccountId }, select: { providerAccountId: true } });
  const subscription = canReadComments ? await subscribeToCommentWebhooks(providerAccountId, accessToken) : { subscribed: false };
  if (!subscription.subscribed && "error" in subscription && subscription.error) {
    console.info(`[instagram] webhook subscription unavailable for ${socialAccountId}: ${subscription.error}`);
  }
  await db.socialAccount.update({
    where: { id: socialAccountId },
    data: subscription.subscribed ? { webhooksSubscribed: true } : { webhooksSubscribed: false, autoReplyEnabled: false },
  });
  await enqueueInstagramSync(socialAccountId);
}

/** SocialAccount columns written from a Unified Login (sign-in and connect). */
export function instagramAccountFields(ig: InstagramLogin) {
  return {
    username: ig.username,
    displayName: ig.name || ig.username,
    avatarUrl: ig.profilePictureUrl,
    scopes: ig.scopes,
    accessTokenEnc: encryptSecret(ig.accessToken),
    tokenExpiresAt: ig.tokenExpiresAt,
    tokenRefreshedAt: new Date(),
    status: "ACTIVE" as const,
    statusMessage: ig.statusMessage,
  };
}

/**
 * Connect / Reconnect the Instagram accounts shared in one Unified Login (OAuth callback). Accounts
 * connected to another Linkee account are skipped; new ones are added while the plan has room
 * (`overLimit` counts the rest).
 */
export async function saveInstagramConnections(
  userId: string,
  accounts: InstagramLogin[],
): Promise<Result<{ ids: string[]; added: number; reconnected: number; overLimit: number }>> {
  const existing = await db.socialAccount.findMany({
    where: { provider: "INSTAGRAM", providerAccountId: { in: accounts.map((a) => a.igUserId) } },
    select: { id: true, userId: true, providerAccountId: true },
  });
  const mine = new Map(existing.filter((e) => e.userId === userId).map((e) => [e.providerAccountId, e.id]));
  const ownedElsewhere = new Set(existing.filter((e) => e.userId !== userId).map((e) => e.providerAccountId));
  const connectable = accounts.filter((a) => !ownedElsewhere.has(a.igUserId));
  if (!connectable.length) {
    return fail(
      accounts.length > 1
        ? "These Instagram accounts are already connected to another Linkee account."
        : "This Instagram account is already connected to another Linkee account.",
    );
  }

  const reconnecting = connectable.flatMap((ig) => {
    const id = mine.get(ig.igUserId);
    return id ? [{ id, ig }] : [];
  });
  const fresh = connectable.filter((a) => !mine.has(a.igUserId));
  const plan = await userPlan(userId);
  const room = Math.max(0, (await connectionLimit({ plan })) - (await db.socialAccount.count({ where: { userId } })));
  const adding = fresh.slice(0, room);
  if (!reconnecting.length && !adding.length) return fail(await connectionLimitMessage(plan));

  const saved = await db.$transaction([
    ...reconnecting.map(({ id, ig }) => db.socialAccount.update({ where: { id }, data: instagramAccountFields(ig), select: { id: true } })),
    ...adding.map((ig) =>
      db.socialAccount.create({
        data: { userId, provider: "INSTAGRAM", providerAccountId: ig.igUserId, ...instagramAccountFields(ig) },
        select: { id: true },
      }),
    ),
  ]);
  await addToPostDraft(userId, saved.slice(reconnecting.length).map((s) => s.id));
  return ok({
    ids: saved.map((s) => s.id),
    added: adding.length,
    reconnected: reconnecting.length,
    overLimit: fresh.length - adding.length,
  });
}

/** Connect / Reconnect the Facebook Pages shared in Meta's dialog (OAuth callback). */
export async function saveFacebookPages(
  userId: string,
  pages: FacebookPage[],
  scopes: string[],
): Promise<Result<{ added: number; reconnected: number }>> {
  const existing = await db.socialAccount.findMany({
    where: { provider: "FACEBOOK", providerAccountId: { in: pages.map((p) => p.id) } },
    select: { providerAccountId: true, userId: true },
  });
  const ownedElsewhere = new Set(existing.filter((e) => e.userId !== userId).map((e) => e.providerAccountId));
  const alreadyMine = new Set(existing.filter((e) => e.userId === userId).map((e) => e.providerAccountId));
  const connectable = pages.filter((p) => !ownedElsewhere.has(p.id));
  if (!connectable.length) {
    return fail(pages.length > 1 ? "These Facebook Pages are already connected to another Linkee account." : "This Facebook Page is already connected to another Linkee account.");
  }

  const fresh = connectable.filter((p) => !alreadyMine.has(p.id));
  const plan = await userPlan(userId);
  if ((await db.socialAccount.count({ where: { userId } })) + fresh.length > (await connectionLimit({ plan }))) return fail(await connectionLimitMessage(plan));

  const statusMessage = scopes.includes("publish_video") ? null : "Video permission wasn't granted. Reconnect and allow video publishing to post videos.";
  const saved = await db.$transaction(
    connectable.map((page) => {
      const fields = {
        displayName: page.name,
        avatarUrl: page.pictureUrl,
        accountType: "PAGE",
        scopes,
        accessTokenEnc: encryptSecret(page.accessToken),
        // Page tokens obtained from a long-lived user token don't expire.
        tokenExpiresAt: null,
        tokenRefreshedAt: new Date(),
        status: "ACTIVE" as const,
        statusMessage,
      };
      return db.socialAccount.upsert({
        where: { provider_providerAccountId: { provider: "FACEBOOK", providerAccountId: page.id } },
        create: { userId, provider: "FACEBOOK", providerAccountId: page.id, ...fields },
        update: fields,
        select: { id: true, providerAccountId: true },
      });
    }),
  );
  await addToPostDraft(
    userId,
    saved.filter((s) => !alreadyMine.has(s.providerAccountId)).map((s) => s.id),
  );
  return ok({ added: fresh.length, reconnected: connectable.length - fresh.length });
}

/**
 * Disconnect removes the connection (its comments and conversations go with it) and drops it from
 * New post. Instagram posts that only came in through this account's comments are removed first;
 * the page and posts published from Linkee stay.
 */
export async function disconnect(userId: string, connectionId: string): Promise<Result<{ provider: Provider }>> {
  const account = await db.socialAccount.findFirst({ where: { id: connectionId, userId }, select: { id: true, provider: true } });
  if (!account) return fail("Connection not found");
  const drafts = await db.post.findMany({ where: { userId, status: "DRAFT", draftDestinations: { has: account.id } }, select: { id: true, draftDestinations: true } });
  await db.$transaction([
    db.post.deleteMany({
      where: {
        userId,
        source: "INSTAGRAM",
        targets: { every: { socialAccountId: account.id } },
        OR: [{ targets: { some: { socialAccountId: account.id } } }, { conversations: { some: { socialAccountId: account.id } } }],
      },
    }),
    ...drafts.map((d) => db.post.update({ where: { id: d.id }, data: { draftDestinations: d.draftDestinations.filter((x) => x !== account.id) } })),
    db.socialAccount.delete({ where: { id: account.id } }),
  ]);
  return ok({ provider: account.provider });
}
