import type { NotificationPayloadType, Prisma } from "@prisma/client";

/**
 * Notifications that open a list ("list created", "shopping started", "shopping finished")
 * point at nothing once the list is deleted or the recipient left its household. Opening
 * one then showed an empty list screen (owner, 8 XII 2026: a list created and deleted at
 * once). Such notifications leave the notification center.
 * Pure: no Prisma, so tests run on plain Node.
 */

/** Payload types whose `payload.listId` is the thing the notification opens. */
const LIST_PAYLOAD_TYPES: ReadonlySet<NotificationPayloadType> = new Set(["LIST", "SHOPPING"]);

export type NotificationTargetRow = {
  id: string;
  payloadType: NotificationPayloadType;
  payload: Prisma.JsonValue;
};

export type ListTarget = {
  id: string;
  status: "active" | "archived" | "deleted";
  workspaceId: string;
};

/** The list a notification opens, null when it opens no list. */
export function notificationListId(row: Omit<NotificationTargetRow, "id">): string | null {
  if (!LIST_PAYLOAD_TYPES.has(row.payloadType)) return null;
  const payload = row.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const listId = (payload as Record<string, unknown>).listId;
  return typeof listId === "string" && listId.length > 0 ? listId : null;
}

/**
 * Ids of the notifications whose list the recipient can no longer open: the list is
 * deleted or missing, or the recipient is no longer a member of its household.
 * A finished list (History) still opens, so its notifications stay.
 */
export function notificationsWithGoneList(
  rows: readonly NotificationTargetRow[],
  lists: readonly ListTarget[],
  memberOfWorkspaceIds: ReadonlySet<string>,
): string[] {
  const byId = new Map(lists.map((list) => [list.id, list]));
  const gone: string[] = [];
  for (const row of rows) {
    const listId = notificationListId(row);
    if (!listId) continue;
    const list = byId.get(listId);
    if (!list || list.status === "deleted" || !memberOfWorkspaceIds.has(list.workspaceId)) {
      gone.push(row.id);
    }
  }
  return gone;
}
