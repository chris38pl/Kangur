import { useAuth } from "@clerk/clerk-expo";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { listWorkspaceMembers } from "./api";
import { withMemberCount } from "./member-refresh";
import type { Workspace } from "./schemas";

/**
 * Members of a space. `refetchInterval` keeps asking while someone may be joining (the
 * invite sheet with a code on the screen).
 */
export function useWorkspaceMembers(
  workspaceId: string | null,
  enabled = true,
  refetchInterval: number | false = false,
) {
  const { getToken, isSignedIn } = useAuth();
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: ["workspace-members", workspaceId],
    enabled: enabled && Boolean(isSignedIn) && Boolean(workspaceId),
    refetchInterval,
    queryFn: async () => {
      const token = await getToken();
      if (!token || !workspaceId) {
        throw new Error("Missing auth token or workspace id");
      }
      const members = await listWorkspaceMembers(token, workspaceId);
      // The space list counts members too: shared-list sync and the push card read it.
      queryClient.setQueryData<Workspace[]>(["workspaces"], (workspaces) =>
        withMemberCount(workspaces, workspaceId, members.length),
      );
      return members;
    },
  });
}
