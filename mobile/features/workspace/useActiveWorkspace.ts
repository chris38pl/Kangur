import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect } from "react";

import {
  ADMIN_BROWSING_WORKSPACE_ID_QUERY_KEY,
  readAdminBrowsingWorkspaceId,
  useAdminBrowsingWorkspaceId,
  writeAdminBrowsingWorkspaceId,
} from "@/features/platform-workspaces/admin-browsing";

import type { Workspace } from "./schemas";

const STORAGE_KEY = "kangur.activeWorkspaceId";

export const ACTIVE_WORKSPACE_ID_QUERY_KEY = ["active-workspace-id"] as const;

/**
 * Makes a space the active one on every screen at once, also outside a component (a tapped
 * notification). Leaving an admin-browsed space for another one clears that overlay.
 */
export async function setActiveWorkspaceId(
  queryClient: QueryClient,
  id: string,
): Promise<void> {
  const currentBrowsingId = await readAdminBrowsingWorkspaceId();
  if (currentBrowsingId && currentBrowsingId !== id) {
    await writeAdminBrowsingWorkspaceId(null);
    queryClient.setQueryData(ADMIN_BROWSING_WORKSPACE_ID_QUERY_KEY, null);
    queryClient.removeQueries({
      queryKey: ["admin-browsing-workspace"],
    });
  }
  queryClient.setQueryData(ACTIVE_WORKSPACE_ID_QUERY_KEY, id);
  await AsyncStorage.setItem(STORAGE_KEY, id);
}

/**
 * Shared active workspace id (AsyncStorage + React Query) so Home / Workspace /
 * Profile / CreateList all see the same selection immediately.
 */
export function useActiveWorkspace(workspaces: Workspace[] | undefined) {
  const queryClient = useQueryClient();
  const { browsingId } = useAdminBrowsingWorkspaceId();

  const idQuery = useQuery({
    queryKey: ACTIVE_WORKSPACE_ID_QUERY_KEY,
    queryFn: async () => AsyncStorage.getItem(STORAGE_KEY),
    staleTime: Infinity,
  });

  const storedId = idQuery.data ?? null;
  const hydrated = idQuery.isSuccess || idQuery.isError;

  const workspacesResolved = workspaces !== undefined;
  const matched = workspaces?.find((w) => w.id === storedId) ?? null;
  /** Admin enter can set storedId before the browsed workspace is merged into `workspaces`. */
  const waitingForAdminOverlay =
    Boolean(storedId) &&
    Boolean(browsingId) &&
    storedId === browsingId &&
    matched == null;

  const activeWorkspace = waitingForAdminOverlay
    ? null
    : (matched ?? workspaces?.[0] ?? null);

  // Persist fallback when stored id is missing/invalid — never while admin overlay is loading.
  useEffect(() => {
    if (!hydrated || !activeWorkspace) return;
    if (storedId === activeWorkspace.id) return;
    if (waitingForAdminOverlay) return;
    if (storedId && browsingId && storedId === browsingId) return;
    void AsyncStorage.setItem(STORAGE_KEY, activeWorkspace.id).then(() => {
      queryClient.setQueryData(ACTIVE_WORKSPACE_ID_QUERY_KEY, activeWorkspace.id);
    });
  }, [
    hydrated,
    activeWorkspace,
    storedId,
    browsingId,
    waitingForAdminOverlay,
    queryClient,
  ]);

  // Drop stale AsyncStorage id (e.g. other env / deleted workspace) so boot
  // never keeps firing /lists|/members|/ai-credits against a 404 id.
  useEffect(() => {
    if (!hydrated || !workspacesResolved) return;
    if (!storedId || matched || waitingForAdminOverlay) return;
    if (browsingId && storedId === browsingId) return;
    void AsyncStorage.removeItem(STORAGE_KEY).then(() => {
      queryClient.setQueryData(ACTIVE_WORKSPACE_ID_QUERY_KEY, null);
    });
  }, [
    hydrated,
    workspacesResolved,
    storedId,
    matched,
    waitingForAdminOverlay,
    browsingId,
    queryClient,
  ]);

  const setActiveId = useCallback(
    (id: string) => setActiveWorkspaceId(queryClient, id),
    [queryClient],
  );

  return {
    activeWorkspace,
    activeId: activeWorkspace?.id ?? storedId,
    /**
     * Safe for network queries. Never returns a stale AsyncStorage id that is
     * not in `workspaces` (except briefly while an admin-browsing overlay loads).
     */
    queryWorkspaceId:
      activeWorkspace?.id ??
      (waitingForAdminOverlay ? storedId : null),
    /** Raw AsyncStorage id — do not use for API calls. */
    storedId,
    setActiveId,
    hydrated,
  };
}
