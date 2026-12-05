-- CreateEnum
CREATE TYPE "SignUpMethod" AS ENUM ('EMAIL', 'GOOGLE', 'INSTAGRAM');

-- CreateEnum
CREATE TYPE "ConvoCategory" AS ENUM ('INTERESTED', 'QUESTIONS', 'FEEDBACK', 'OTHER');

-- CreateEnum
CREATE TYPE "ConvoStatus" AS ENUM ('WAITING', 'REPLIED', 'SENT_DM', 'SKIPPED');

-- CreateEnum
CREATE TYPE "MessageDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "PostSource" AS ENUM ('LINKEE', 'INSTAGRAM');

-- AlterEnum
ALTER TYPE "AiPurpose" ADD VALUE 'CLASSIFY';

-- AlterEnum
ALTER TYPE "ReplySource" ADD VALUE 'AUTOMATION';

-- AlterEnum
ALTER TYPE "TargetStatus" ADD VALUE 'UNCONFIRMED';

-- DropIndex
DROP INDEX "Post_userId_createdAt_idx";

-- DropIndex
DROP INDEX "PostTarget_socialAccountId_idx";

-- AlterTable
ALTER TABLE "BioPage" ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "draft" JSONB,
ADD COLUMN     "draftAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CommentReply" ADD COLUMN     "automationId" TEXT;

-- AlterTable
ALTER TABLE "InstagramComment" ADD COLUMN     "conversationId" TEXT;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "draftDestinations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "remoteThumbnailUrl" TEXT,
ADD COLUMN     "source" "PostSource" NOT NULL DEFAULT 'LINKEE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "googleSub" TEXT,
ADD COLUMN     "onboardedAt" TIMESTAMP(3),
ADD COLUMN     "referredById" TEXT,
ADD COLUMN     "showWelcome" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "signUpMethod" "SignUpMethod" NOT NULL DEFAULT 'EMAIL',
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "passwordHash" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageDayStat" (
    "pageId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PageDayStat_pkey" PRIMARY KEY ("pageId","day")
);

-- CreateTable
CREATE TABLE "LinkDayStat" (
    "linkId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LinkDayStat_pkey" PRIMARY KEY ("linkId","day")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "personKey" TEXT NOT NULL,
    "personUsername" TEXT NOT NULL,
    "dmRecipientId" TEXT,
    "category" "ConvoCategory" NOT NULL DEFAULT 'OTHER',
    "aiCategory" "ConvoCategory" NOT NULL DEFAULT 'OTHER',
    "categoryByYou" BOOLEAN NOT NULL DEFAULT false,
    "status" "ConvoStatus" NOT NULL DEFAULT 'WAITING',
    "unread" BOOLEAN NOT NULL DEFAULT true,
    "publicDraft" TEXT,
    "publicDraftFromAi" BOOLEAN NOT NULL DEFAULT false,
    "dmDraft" TEXT,
    "dmDraftFromAi" BOOLEAN NOT NULL DEFAULT false,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DirectMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "direction" "MessageDirection" NOT NULL,
    "text" TEXT NOT NULL,
    "source" "ReplySource",
    "linkTitle" TEXT,
    "linkUrl" TEXT,
    "replyToCommentId" TEXT,
    "automationId" TEXT,
    "remoteMessageId" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DirectMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Automation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keywords" TEXT[],
    "anyPost" BOOLEAN NOT NULL DEFAULT true,
    "postIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "replies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dm" TEXT NOT NULL,
    "linkTitle" TEXT,
    "linkUrl" TEXT,
    "on" BOOLEAN NOT NULL DEFAULT true,
    "triggered" INTEGER NOT NULL DEFAULT 0,
    "dmsSent" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Automation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Conversation_userId_status_lastActivityAt_idx" ON "Conversation"("userId", "status", "lastActivityAt");

-- CreateIndex
CREATE INDEX "Conversation_socialAccountId_dmRecipientId_idx" ON "Conversation"("socialAccountId", "dmRecipientId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_postId_personKey_key" ON "Conversation"("postId", "personKey");

-- CreateIndex
CREATE UNIQUE INDEX "DirectMessage_remoteMessageId_key" ON "DirectMessage"("remoteMessageId");

-- CreateIndex
CREATE INDEX "DirectMessage_conversationId_sentAt_idx" ON "DirectMessage"("conversationId", "sentAt");

-- CreateIndex
CREATE INDEX "Automation_userId_deletedAt_idx" ON "Automation"("userId", "deletedAt");

-- CreateIndex
CREATE INDEX "InstagramComment_conversationId_commentedAt_idx" ON "InstagramComment"("conversationId", "commentedAt");

-- CreateIndex
CREATE INDEX "Post_userId_status_createdAt_idx" ON "Post"("userId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PostTarget_socialAccountId_remotePostId_idx" ON "PostTarget"("socialAccountId", "remotePostId");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

-- CreateIndex
CREATE INDEX "User_referredById_idx" ON "User"("referredById");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageDayStat" ADD CONSTRAINT "PageDayStat_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "BioPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkDayStat" ADD CONSTRAINT "LinkDayStat_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "BioLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "Automation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstagramComment" ADD CONSTRAINT "InstagramComment_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommentReply" ADD CONSTRAINT "CommentReply_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "Automation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Automation" ADD CONSTRAINT "Automation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────────── Backfill existing data ─────────────

-- Accounts created before onboarding existed already have a page: treat them as onboarded.
UPDATE "User" SET "onboardedAt" = "createdAt" WHERE "onboardedAt" IS NULL;

-- Live profile photo URL from the uploaded avatar.
UPDATE "BioPage" p SET "avatarUrl" = '/media/' || m."storageKey"
FROM "MediaAsset" m WHERE p."avatarMediaId" = m."id" AND p."avatarUrl" IS NULL;

-- Instagram posts behind existing comments that weren't published from Linkee become
-- INSTAGRAM-sourced posts (with a PUBLISHED target pointing at the Instagram media).
CREATE TEMP TABLE "_ig_media" AS
SELECT DISTINCT ON (c."socialAccountId", c."igMediaId")
  c."socialAccountId", c."igMediaId", c."mediaCaption", c."mediaPermalink", c."mediaThumbnailUrl", c."commentedAt",
  a."userId", a."displayName", a."username"
FROM "InstagramComment" c
JOIN "SocialAccount" a ON a."id" = c."socialAccountId"
WHERE NOT EXISTS (
  SELECT 1 FROM "PostTarget" t WHERE t."socialAccountId" = c."socialAccountId" AND t."remotePostId" = c."igMediaId"
)
ORDER BY c."socialAccountId", c."igMediaId", c."commentedAt";

ALTER TABLE "_ig_media" ADD COLUMN "postId" TEXT NOT NULL DEFAULT gen_random_uuid()::text;

INSERT INTO "Post" ("id", "userId", "source", "caption", "status", "remoteThumbnailUrl", "submittedAt", "createdAt", "updatedAt")
SELECT "postId", "userId", 'INSTAGRAM', COALESCE("mediaCaption", ''), 'SUBMITTED', "mediaThumbnailUrl", "commentedAt", "commentedAt", CURRENT_TIMESTAMP
FROM "_ig_media";

INSERT INTO "PostTarget" ("id", "postId", "socialAccountId", "provider", "accountName", "status", "remotePostId", "remoteUrl", "publishedAt", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "postId", "socialAccountId", 'INSTAGRAM', COALESCE("username", "displayName"), 'PUBLISHED', "igMediaId", "mediaPermalink", "commentedAt", "commentedAt", CURRENT_TIMESTAMP
FROM "_ig_media";

-- One conversation per person per post, from existing top-level comments.
CREATE TEMP TABLE "_convo" AS
SELECT
  gen_random_uuid()::text AS "id",
  a."userId", c."socialAccountId", t."postId",
  COALESCE(c."authorIgId", c."authorUsername", c."id") AS "personKey",
  MAX(COALESCE(c."authorUsername", 'instagram user')) AS "personUsername",
  BOOL_OR(c."status" = 'NEW') AS "waiting",
  BOOL_AND(c."status" = 'SKIPPED') AS "skipped",
  MAX(c."commentedAt") AS "lastActivityAt",
  MIN(c."createdAt") AS "createdAt"
FROM "InstagramComment" c
JOIN "SocialAccount" a ON a."id" = c."socialAccountId"
JOIN "PostTarget" t ON t."socialAccountId" = c."socialAccountId" AND t."remotePostId" = c."igMediaId"
WHERE c."parentIgCommentId" IS NULL
GROUP BY a."userId", c."socialAccountId", t."postId", COALESCE(c."authorIgId", c."authorUsername", c."id");

INSERT INTO "Conversation" ("id", "userId", "socialAccountId", "postId", "personKey", "personUsername", "status", "unread", "lastActivityAt", "createdAt", "updatedAt")
SELECT "id", "userId", "socialAccountId", "postId", "personKey", "personUsername",
  (CASE WHEN "waiting" THEN 'WAITING' WHEN "skipped" THEN 'SKIPPED' ELSE 'REPLIED' END)::"ConvoStatus",
  false, "lastActivityAt", "createdAt", CURRENT_TIMESTAMP
FROM "_convo"
ON CONFLICT ("postId", "personKey") DO NOTHING;

UPDATE "InstagramComment" c SET "conversationId" = v."id"
FROM "_convo" v
JOIN "PostTarget" t ON t."postId" = v."postId" AND t."socialAccountId" = v."socialAccountId"
WHERE c."socialAccountId" = v."socialAccountId"
  AND c."igMediaId" = t."remotePostId"
  AND c."parentIgCommentId" IS NULL
  AND COALESCE(c."authorIgId", c."authorUsername", c."id") = v."personKey";

DROP TABLE "_ig_media";
DROP TABLE "_convo";
