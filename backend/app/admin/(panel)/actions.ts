"use server";

import { requireAdminAction } from "@/features/admin/auth";
import { getPresence, type Presence } from "@/features/admin/presence";

/** "Teraz w aplikacji" every 30 seconds. A server action: anyone can call it, so it checks. */
export async function refreshPresence(includeTagged: boolean): Promise<Presence> {
  await requireAdminAction();
  return getPresence(new Date(), includeTagged === true);
}
