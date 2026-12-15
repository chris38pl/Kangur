import { createClerkClient } from "@clerk/backend";

import type { ProfilePhotoDeps } from "@/lib/photos/profilePhoto";
import { prisma } from "@/lib/prisma";

/** The real Clerk and database behind lib/photos/profilePhoto.ts. */
export const profilePhotoDeps: ProfilePhotoDeps = {
  async clerkPicture(clerkId) {
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) throw new Error("CLERK_SECRET_KEY is not configured");
    const user = await createClerkClient({ secretKey }).users.getUser(clerkId);
    return { hasImage: user.hasImage, imageUrl: user.imageUrl };
  },

  /**
   * Plain SQL, so User.updatedAt (sent to the app in /me) stays as it is: asking Clerk is not
   * a change the person made.
   */
  async savePhoto(userId, photoUrl, askedAt) {
    await prisma.$executeRaw`
      UPDATE "User"
      SET "photoUrl" = ${photoUrl},
          "photoCheckedAt" = ${askedAt}::timestamptz AT TIME ZONE 'UTC'
      WHERE "id" = ${userId}
        AND ("photoCheckedAt" IS NULL
          OR "photoCheckedAt" < ${askedAt}::timestamptz AT TIME ZONE 'UTC')`;
  },

  now: () => Date.now(),
};
