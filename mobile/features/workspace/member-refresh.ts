import type { QueryClient } from "@tanstack/react-query";

import type { Workspace } from "./schemas";

/**
 * Who is in a space changes on another phone: someone scans the code or opens the link.
 * Nothing tells this phone right away (the push permission is asked only once a second
 * person is in the space), so the screens that show it refresh on their own:
 * - the invite sheet asks every few seconds while a code is on the screen;
 * - closing the sheet, the app coming back to the front and a push about the space
 *   refresh the member list and the pending invitations;
 * - every member list that arrives also fixes the member count of the space list, which
 *   starts the shared-list sync and the notification card. The space list itself is not
 *   fetched again here: the Space screen shows an error when that fetch fails offline.
 */

/** How often the invite sheet asks who is in the space while a code is on the screen. */
export const CODE_WATCH_INTERVAL_MS = 4_000;

/** The space list with a fresh member count for one space; the same array when it is right. */
export function withMemberCount(
  workspaces: Workspace[] | undefined,
  workspaceId: string,
  memberCount: number,
): Workspace[] | undefined {
  if (!workspaces) return workspaces;
  let changed = false;
  const next = workspaces.map((workspace) => {
    if (workspace.id !== workspaceId || workspace.memberCount === memberCount) {
      return workspace;
    }
    changed = true;
    return { ...workspace, memberCount };
  });
  return changed ? next : workspaces;
}

/**
 * The space a push is about when it is about a space (someone joined, a list was removed):
 * its id, null when the payload names none, undefined for every other push.
 */
export function workspaceOfSpacePush(
  data: Record<string, unknown> | undefined,
): string | null | undefined {
  if (data?.payloadType !== "WORKSPACE") return undefined;
  const payload = data.payload;
  if (!payload || typeof payload !== "object") return null;
  const workspaceId = (payload as { workspaceId?: unknown }).workspaceId;
  return typeof workspaceId === "string" && workspaceId.length > 0 ? workspaceId : null;
}

/** Fetch the member list and pending invitations again: of one space, or of all of them. */
export async function refreshWorkspacePeople(
  queryClient: QueryClient,
  workspaceId: string | null,
): Promise<void> {
  const of = (key: string) => (workspaceId ? [key, workspaceId] : [key]);
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: of("workspace-members") }),
    queryClient.invalidateQueries({ queryKey: of("workspace-invitations") }),
  ]);
}
