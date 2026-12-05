-- Admin: who can open /admin, locked accounts, and runtime settings.
ALTER TABLE "User" ADD COLUMN "isAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "lockedAt" TIMESTAMP(3);

CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL DEFAULT 'app',
    "freeMaxConnections" INTEGER NOT NULL DEFAULT 3,
    "proMaxConnections" INTEGER NOT NULL DEFAULT 10,
    "proAiDraftsPerDay" INTEGER NOT NULL DEFAULT 200,
    "proAutoRepliesPerDay" INTEGER NOT NULL DEFAULT 100,
    "upgradeUrl" TEXT,
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiModel" TEXT,
    "signupsOpen" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);
