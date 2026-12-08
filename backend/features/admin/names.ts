import { personName } from "@/lib/admin/presenceRules";
import { prisma } from "@/lib/prisma";

/** The name on the "Co się działo" filter chip; null when the account is gone. */
export async function personLabel(id: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { email: true, displayName: true, lastNameInitial: true },
  });
  return user ? personName(user) : null;
}

/** The household name on the "Co się działo" filter chip; null when it is gone. */
export async function householdLabel(id: string): Promise<string | null> {
  const home = await prisma.workspace.findUnique({ where: { id }, select: { name: true } });
  return home?.name ?? null;
}
