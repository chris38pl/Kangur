-- Profile pictures on the member list of a space: the address of the picture in Clerk and when
-- Clerk was last asked for it (lib/photos/profilePhoto.ts). Both start empty and fill in when
-- the person opens the app. Additive only.
-- Rollback:
--   ALTER TABLE "User" DROP COLUMN "photoUrl", DROP COLUMN "photoCheckedAt";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "photoCheckedAt" TIMESTAMP(3),
ADD COLUMN     "photoUrl" TEXT;
