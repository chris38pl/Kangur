import { prisma } from "@/lib/prisma";

import {
  notificationListId,
  notificationsWithGoneList,
  type NotificationTargetRow,
} from "./goneListTargets";
import { notificationRepository } from "./notificationRepository";

/**
 * Archives the recipient's notifications whose list they can no longer open
 * (goneListTargets.ts), so the notification center never leads to an empty list.
 * Runs when the app reads its notifications, so it also covers ones sent before this
 * check existed and every way a list can disappear (deleted, household left or removed).
 * Returns the ids it archived.
 */
export async function archiveGoneListNotifications(
  userId: string,
  rows: readonly NotificationTargetRow[],
): Promise<Set<string>> {
  const listIds = [
    ...new Set(rows.map((row) => notificationListId(row)).filter((id): id is string => id !== null)),
  ];
  if (listIds.length === 0) return new Set();

  const [lists, memberships] = await Promise.all([
    prisma.shoppingList.findMany({
      where: { id: { in: listIds } },
      select: { id: true, status: true, workspaceId: true },
    }),
    prisma.workspaceMember.findMany({
      where: { userId },
      select: { workspaceId: true },
    }),
  ]);

  const gone = notificationsWithGoneList(
    rows,
    lists,
    new Set(memberships.map((membership) => membership.workspaceId)),
  );
  if (gone.length > 0) {
    await notificationRepository.archive(userId, gone);
  }
  return new Set(gone);
}
