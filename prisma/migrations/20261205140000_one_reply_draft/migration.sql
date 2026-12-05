-- One reply box per conversation: the same draft goes out with Post (public reply) or DM.
ALTER TABLE "Conversation" RENAME COLUMN "publicDraft" TO "draft";
ALTER TABLE "Conversation" RENAME COLUMN "publicDraftFromAi" TO "draftFromAi";

-- Keep a DM draft where there was no reply draft.
UPDATE "Conversation" SET "draft" = "dmDraft", "draftFromAi" = "dmDraftFromAi"
WHERE "draft" IS NULL AND "dmDraft" IS NOT NULL;

ALTER TABLE "Conversation" DROP COLUMN "dmDraft",
DROP COLUMN "dmDraftFromAi";
