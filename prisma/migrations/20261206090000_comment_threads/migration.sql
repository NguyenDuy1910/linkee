-- Comments become Instagram threads: one Conversation per top-level comment (a reply joins its
-- parent's thread) instead of one per person per post. Also: Admin-editable AI prompts.

-- ── AI prompts ──────────────────────────────────────────────────────────────
CREATE TYPE "PromptKind" AS ENUM ('PUBLIC_REPLY', 'DM', 'CLASSIFY');

CREATE TABLE "AiPrompt" (
    "provider" "SocialProvider" NOT NULL,
    "kind" "PromptKind" NOT NULL,
    "instructions" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "AiPrompt_pkey" PRIMARY KEY ("provider","kind")
);

-- ── Threads ─────────────────────────────────────────────────────────────────
ALTER TABLE "Conversation" ADD COLUMN "threadKey" TEXT;

-- Every stored comment, its old conversation, post and thread (top-level comment id).
CREATE TEMP TABLE thread_map AS
SELECT c."id" AS comment_id,
       c."conversationId" AS old_id,
       cv."postId" AS post_id,
       COALESCE(c."parentIgCommentId", c."igCommentId") AS thread_key,
       c."authorUsername" AS author,
       c."commentedAt" AS at,
       c."status" AS status,
       (c."parentIgCommentId" IS NULL) AS is_root
FROM "InstagramComment" c
JOIN "Conversation" cv ON cv."id" = c."conversationId";

-- One new conversation per (post, thread). Settings come from the old conversation of the
-- top-level comment (else of the thread's first comment); the starter is that comment's author.
CREATE TEMP TABLE threads AS
SELECT DISTINCT ON (post_id, thread_key)
       post_id,
       thread_key,
       old_id AS source_id,
       author,
       'thr_' || md5(post_id || ':' || thread_key) AS new_id
FROM thread_map
ORDER BY post_id, thread_key, is_root DESC, at ASC;

-- Newest comment per thread decides the status.
CREATE TEMP TABLE thread_last AS
SELECT DISTINCT ON (t.new_id) t.new_id, tm.status AS last_status, tm.at AS last_at
FROM threads t
JOIN thread_map tm ON tm.post_id = t.post_id AND tm.thread_key = t.thread_key
ORDER BY t.new_id, tm.at DESC;

INSERT INTO "Conversation" (
    "id", "userId", "socialAccountId", "postId", "personKey", "threadKey", "personUsername",
    "dmRecipientId", "category", "aiCategory", "categoryByYou", "status", "unread",
    "draft", "draftFromAi", "lastActivityAt", "createdAt", "updatedAt"
)
SELECT t.new_id,
       o."userId",
       o."socialAccountId",
       o."postId",
       t.new_id,
       t.thread_key,
       COALESCE(t.author, o."personUsername"),
       CASE WHEN t.author = o."personUsername" THEN o."dmRecipientId" END,
       o."category",
       o."aiCategory",
       o."categoryByYou",
       CASE
         WHEN tl.last_status = 'NEW' THEN 'WAITING'::"ConvoStatus"
         WHEN tl.last_status = 'SKIPPED' THEN 'SKIPPED'::"ConvoStatus"
         WHEN EXISTS (
           SELECT 1 FROM "DirectMessage" d
           JOIN thread_map tm ON tm.comment_id = d."replyToCommentId"
           WHERE tm.post_id = t.post_id AND tm.thread_key = t.thread_key AND d."direction" = 'OUT'
         ) THEN 'SENT_DM'::"ConvoStatus"
         ELSE 'REPLIED'::"ConvoStatus"
       END,
       (tl.last_status = 'NEW' AND o."unread"),
       NULL,
       false,
       GREATEST(tl.last_at, o."createdAt"),
       o."createdAt",
       CURRENT_TIMESTAMP
FROM threads t
JOIN "Conversation" o ON o."id" = t.source_id
JOIN thread_last tl ON tl.new_id = t.new_id;

-- Comments move to their thread.
UPDATE "InstagramComment" c
SET "conversationId" = t.new_id
FROM thread_map tm
JOIN threads t ON t.post_id = tm.post_id AND t.thread_key = tm.thread_key
WHERE c."id" = tm.comment_id;

-- Private replies follow the comment they answered.
UPDATE "DirectMessage" d
SET "conversationId" = c."conversationId"
FROM "InstagramComment" c
WHERE d."replyToCommentId" = c."id" AND c."conversationId" IS NOT NULL;

-- Other DMs (incoming, follow-ups) go to the person's newest thread from the same old conversation.
UPDATE "DirectMessage" d
SET "conversationId" = dest.new_id
FROM (
  SELECT DISTINCT ON (tm.old_id) tm.old_id, t.new_id
  FROM thread_map tm
  JOIN threads t ON t.post_id = tm.post_id AND t.thread_key = tm.thread_key
  JOIN "Conversation" o ON o."id" = tm.old_id
  ORDER BY tm.old_id, (tm.author = o."personUsername") DESC, tm.at DESC
) dest
WHERE d."conversationId" = dest.old_id;

-- Old per-person conversations are now empty.
DELETE FROM "Conversation" WHERE "threadKey" IS NULL;

DROP INDEX "Conversation_postId_personKey_key";
ALTER TABLE "Conversation" DROP COLUMN "personKey";
ALTER TABLE "Conversation" ALTER COLUMN "threadKey" SET NOT NULL;
CREATE UNIQUE INDEX "Conversation_postId_threadKey_key" ON "Conversation"("postId", "threadKey");
