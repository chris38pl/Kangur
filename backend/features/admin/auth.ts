import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { ADMIN_NO_ACCESS, ADMIN_SIGN_IN } from "@/lib/admin/paths";
import { prisma } from "@/lib/prisma";

export type AdminUser = {
  id: string;
  email: string;
  displayName: string | null;
};

type Lookup = AdminUser | "signed-out" | "not-admin";

/**
 * The Clerk web session, then the Kangur account behind it. Only platformRole ADMIN gets
 * through: a hidden menu is not authorization (see lib/authorize.ts).
 */
async function lookUpAdmin(): Promise<Lookup> {
  const { userId } = await auth();
  if (!userId) return "signed-out";
  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true, email: true, displayName: true, platformRole: true },
  });
  if (!user || user.platformRole !== "ADMIN") return "not-admin";
  return { id: user.id, email: user.email, displayName: user.displayName };
}

/**
 * For panel pages and their layout, once per request. Signed out goes to sign-in, any other
 * account to a page that only offers to sign out.
 */
export const requireAdminPage = cache(async (): Promise<AdminUser> => {
  const result = await lookUpAdmin();
  if (result === "signed-out") redirect(ADMIN_SIGN_IN);
  if (result === "not-admin") redirect(ADMIN_NO_ACCESS);
  return result;
});

/** For server actions, which anyone can call: refuse without a redirect. */
export async function requireAdminAction(): Promise<AdminUser> {
  const result = await lookUpAdmin();
  if (typeof result === "string") throw new Error("Brak dostępu do panelu.");
  return result;
}

/** For the sign-in and no-access pages. */
export async function adminSessionState(): Promise<"signed-out" | "admin" | "not-admin"> {
  const result = await lookUpAdmin();
  return typeof result === "string" ? result : "admin";
}
