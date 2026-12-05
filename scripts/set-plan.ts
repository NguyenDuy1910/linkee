/**
 * Operator utility (no payment gateway exists yet): grant or revoke Linkee Pro.
 * Accounts are found by email, or by username (Instagram sign-ups have no email).
 *   npm run plan:set -- user@example.com PRO
 *   npm run plan:set -- maya.makes FREE
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

async function main() {
  const [who, plan] = process.argv.slice(2);
  if (!who || (plan !== "PRO" && plan !== "FREE")) {
    console.error("Usage: npm run plan:set -- <email|username> <PRO|FREE>");
    process.exit(1);
  }
  const key = who.trim().toLowerCase().replace(/^@/, "");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const found = key.includes("@")
      ? await db.user.findUnique({ where: { email: key }, select: { id: true } })
      : await db.bioPage.findUnique({ where: { slug: key }, select: { id: true, userId: true } }).then((p) => (p ? { id: p.userId } : null));
    if (!found) {
      console.error(`No user with ${key.includes("@") ? "email" : "username"} ${key}`);
      process.exitCode = 1;
      return;
    }
    const user = await db.user.update({
      where: { id: found.id },
      data: { plan },
      select: { email: true, plan: true, bioPage: { select: { slug: true } } },
    });
    console.log(`${user.email ?? `linkee.bio/${user.bioPage?.slug ?? key}`} is now on ${user.plan}`);
  } finally {
    await db.$disconnect();
  }
}

void main();
