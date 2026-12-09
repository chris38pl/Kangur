-- Admin panel: who granted Premium by hand when no panel account did, shown as the person
-- (e.g. "Claude Code" for a grant written in SQL before the panel). Additive only.
-- Rollback:
--   ALTER TABLE "PremiumGrant" DROP COLUMN "grantedByName";

-- AlterTable
ALTER TABLE "PremiumGrant" ADD COLUMN     "grantedByName" TEXT;
