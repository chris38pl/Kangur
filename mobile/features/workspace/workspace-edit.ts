import type { QueryClient } from "@tanstack/react-query";

/**
 * Who may change a space and what to say when a change fails. The server lets only the
 * owner and admins rename a space, change its icon or remove people, and answers 403 to
 * everyone else; the app used to offer the edit to members and then stayed silent.
 */

type Role = "owner" | "admin" | "member";

/** Name and icon of a space: the owner and admins only, as on the server. */
export function canEditWorkspace(role: Role | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

/** The line a failed save shows in its sheet: no permission, or anything else. */
export function saveFailureKey(
  error: unknown,
  action: "edit" | "removeMember",
): string {
  const forbidden = statusOf(error) === 403;
  if (action === "edit") {
    return forbidden ? "workspace.editForbidden" : "workspace.editFailed";
  }
  return forbidden ? "workspace.removeMemberForbidden" : "workspace.removeMemberFailed";
}

/**
 * Pull to refresh on the Space screen: the list of spaces (name, icon, member count) and
 * who is in the open space, with its pending invitations. A failed fetch keeps what is on
 * the screen.
 */
export async function refreshSpaceScreen(
  queryClient: QueryClient,
  workspaceId: string,
): Promise<void> {
  await Promise.all([
    queryClient.refetchQueries({ queryKey: ["workspaces"] }),
    queryClient.refetchQueries({ queryKey: ["workspace-members", workspaceId] }),
    queryClient.refetchQueries({ queryKey: ["workspace-invitations", workspaceId] }),
  ]);
}
