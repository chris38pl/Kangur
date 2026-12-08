import type { AppNotification } from "./schemas";

/**
 * What a tapped notification opens, without React Native, so `node --test` checks it
 * (notification-open.test.ts). navigate.ts does the opening.
 */

/**
 * Type of a push from a server before 8 XII 2026, which sent none. Such a push opens by its
 * payload type alone, as it always did, so "Nowa osoba dołączyła" from it still opens nothing.
 */
export const PUSH_WITHOUT_TYPE = "";

/** The notification a tapped push stands for, built from the data the server put in it. */
export function notificationFromPushData(
  requestId: string,
  data: Record<string, unknown>,
  now: string,
): AppNotification | null {
  const payloadType = data.payloadType;
  if (typeof payloadType !== "string") return null;

  return {
    id: typeof data.notificationId === "string" ? data.notificationId : requestId,
    type:
      typeof data.type === "string" && data.type.length > 0
        ? data.type
        : PUSH_WITHOUT_TYPE,
    status: "READ",
    title: "",
    body: "",
    actorUserId: null,
    workspaceId: null,
    sourceId: null,
    payloadType,
    payloadSchemaVersion:
      typeof data.payloadSchemaVersion === "number"
        ? data.payloadSchemaVersion
        : 1,
    payload: data.payload,
    createdAt: now,
    readAt: now,
  };
}

/**
 * Where "Nowa osoba dołączyła" goes:
 * - `space`: the Space screen, its member list shows the new person. With a workspaceId,
 *   that space becomes the active one first; null keeps the active space (no space named).
 * - `start`: the user is no longer in that space (left or removed), so the plain Start.
 */
export type JoinedSpaceTarget =
  | { kind: "space"; workspaceId: string | null }
  | { kind: "start" };

/**
 * Where a tap on "Nowa osoba dołączyła" goes; null for every other notification.
 * `memberships` is the user's list of spaces, undefined while it is not loaded: then the
 * notification is trusted, and the active-space hook moves to the first space if the user
 * turns out not to be in it.
 */
export function joinedSpaceTarget(
  notification: Pick<AppNotification, "type" | "workspaceId" | "payload">,
  memberships: readonly { id: string }[] | undefined,
): JoinedSpaceTarget | null {
  if (notification.type !== "WORKSPACE_MEMBER_JOINED") return null;

  // The notification list has the space as a field; a push has it only in the payload.
  const workspaceId =
    notification.workspaceId || workspaceIdOf(notification.payload);
  if (!workspaceId) return { kind: "space", workspaceId: null };
  if (memberships && !memberships.some((space) => space.id === workspaceId)) {
    return { kind: "start" };
  }
  return { kind: "space", workspaceId };
}

function workspaceIdOf(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const workspaceId = (payload as { workspaceId?: unknown }).workspaceId;
  return typeof workspaceId === "string" && workspaceId.length > 0
    ? workspaceId
    : null;
}
