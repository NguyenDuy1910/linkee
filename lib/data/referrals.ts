import "server-only";
import { shortName } from "@/lib/data/account-rules";
import { iso } from "@/lib/data/access";
import type { ReferredPerson } from "@/lib/data/types";
import { db } from "@/lib/db";

/** Share of every payment from a referred person, and for how long. */
export const REFERRAL_SHARE = 0.2;
export const REFERRAL_MONTHS = 24;

export interface Referrals {
  /** Without scheme: linkee.bio/join/<username> */
  link: string;
  people: ReferredPerson[];
  totals: { signUps: number; paying: number; earned: number };
}

/**
 * People who signed up through the user's link or page badge. Only the first letters of their name
 * leave the server. `earned` stays 0 until online payments exist.
 */
export async function getReferrals(userId: string): Promise<Referrals> {
  const [page, referred] = await Promise.all([
    db.bioPage.findUnique({ where: { userId }, select: { slug: true } }),
    db.user.findMany({
      where: { referredById: userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, plan: true, createdAt: true, bioPage: { select: { displayName: true, slug: true } } },
    }),
  ]);
  const people: ReferredPerson[] = referred.map((u) => ({
    id: u.id,
    name: shortName(u.name || u.bioPage?.displayName || u.bioPage?.slug || "?"),
    joinedAt: iso(u.createdAt),
    plan: u.plan,
    earned: 0,
  }));
  return {
    link: `linkee.bio/join/${page?.slug ?? ""}`,
    people,
    totals: {
      signUps: people.length,
      paying: people.filter((p) => p.plan === "PRO").length,
      earned: people.reduce((n, p) => n + p.earned, 0),
    },
  };
}
