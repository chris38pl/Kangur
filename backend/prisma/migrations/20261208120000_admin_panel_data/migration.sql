-- Admin panel, stage 0: data. Additive only: code before this migration ignores all of it.
-- * User: account tag (own, test, store review) with who and when; "ostatnio w aplikacji"
--   (time, system, app version), written at most every 2 minutes per person.
-- * UserActivityDay: one row per person and day of use, for active people per day.
-- * PremiumGrant: Premium given by hand: who, when, note, end date; history after revoke.
-- Rollback:
--   DROP TABLE "PremiumGrant";
--   DROP TABLE "UserActivityDay";
--   ALTER TABLE "User" DROP COLUMN "accountTag", DROP COLUMN "accountTagSetAt",
--     DROP COLUMN "accountTagSetByUserId", DROP COLUMN "lastSeenAt",
--     DROP COLUMN "lastSeenPlatform", DROP COLUMN "lastSeenAppVersion";
--   DROP TYPE "AccountTag";

-- CreateEnum
CREATE TYPE "AccountTag" AS ENUM ('regular', 'own', 'test', 'store_review');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "accountTag" "AccountTag" NOT NULL DEFAULT 'regular',
ADD COLUMN     "accountTagSetAt" TIMESTAMP(3),
ADD COLUMN     "accountTagSetByUserId" TEXT,
ADD COLUMN     "lastSeenAppVersion" TEXT,
ADD COLUMN     "lastSeenAt" TIMESTAMP(3),
ADD COLUMN     "lastSeenPlatform" TEXT;

-- CreateTable
CREATE TABLE "UserActivityDay" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "UserActivityDay_pkey" PRIMARY KEY ("userId","day")
);

-- CreateTable
CREATE TABLE "PremiumGrant" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "grantedByUserId" TEXT,
    "note" TEXT,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedByUserId" TEXT,

    CONSTRAINT "PremiumGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserActivityDay_day_idx" ON "UserActivityDay"("day");

-- CreateIndex
CREATE INDEX "PremiumGrant_workspaceId_createdAt_idx" ON "PremiumGrant"("workspaceId", "createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_accountTagSetByUserId_fkey" FOREIGN KEY ("accountTagSetByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserActivityDay" ADD CONSTRAINT "UserActivityDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PremiumGrant" ADD CONSTRAINT "PremiumGrant_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PremiumGrant" ADD CONSTRAINT "PremiumGrant_grantedByUserId_fkey" FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PremiumGrant" ADD CONSTRAINT "PremiumGrant_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: ADMIN accounts are the owner's own, so the panel leaves them out of the numbers
-- from the start. Who and when stay empty: set by this migration, not by a person.
UPDATE "User" SET "accountTag" = 'own' WHERE "platformRole" = 'ADMIN';

-- Backfill: Premium given in SQL before the panel. Every store purchase sets
-- activePurchaseId, so a Subscription that gives Premium without one was written by hand
-- (3 households on production, 8 XII 2026). No giver and no note: "before the panel".
INSERT INTO "PremiumGrant" ("id", "workspaceId", "endsAt", "createdAt")
SELECT gen_random_uuid()::text, s."workspaceId", s."currentPeriodEnd", s."createdAt"
FROM "Subscription" s
WHERE s."activePurchaseId" IS NULL
  AND s."status" IN ('active', 'trialing');
