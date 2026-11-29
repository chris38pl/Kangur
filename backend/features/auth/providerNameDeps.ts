import { createClerkClient } from "@clerk/backend";

import type { ProviderNameDeps } from "@/lib/names/providerName";
import { prisma } from "@/lib/prisma";

/** The real Clerk and database behind lib/names/providerName.ts. */
export const providerNameDeps: ProviderNameDeps = {
  async clerkName(clerkId) {
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) throw new Error("CLERK_SECRET_KEY is not configured");
    const user = await createClerkClient({ secretKey }).users.getUser(clerkId);
    return { firstName: user.firstName, lastName: user.lastName };
  },

  async saveName(userId, fields) {
    const { count } = await prisma.user.updateMany({
      where: { id: userId, displayNameSource: null },
      data: { ...fields, displayNameSource: "provider" },
    });
    return count === 1;
  },

  now: () => Date.now(),
};
