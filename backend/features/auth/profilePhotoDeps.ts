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

  async savePhoto(userId, photoUrl, askedAt) {
    await prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ photoCheckedAt: null }, { photoCheckedAt: { lt: askedAt } }],
      },
      data: { photoUrl, photoCheckedAt: askedAt },
    });
  },

  now: () => Date.now(),
};
