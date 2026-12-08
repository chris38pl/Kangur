import { useAuth } from "@clerk/clerk-expo";
import { useQuery } from "@tanstack/react-query";

import { ApiClientError } from "@/lib/api/client";

import { getShoppingList } from "./api";
import { isFinalListError } from "./list-availability";

/** The list screen's copy of a list, History lists included. */
export function listScreenQueryKey(listId: string | null) {
  return ["shopping-list", listId, "allow-archived"] as const;
}

/** The API error code, null for anything else (no signal, a bug). */
export function listErrorCode(error: unknown): string | null {
  return error instanceof ApiClientError ? error.code : null;
}

/**
 * The list as its screen loads it. A notification that leads to a list asks the same
 * query: it learns first whether the list is gone, and "Otwórz listę" opens it warm.
 */
export function useListForScreen(listId: string | null, enabled = true) {
  const { getToken, isSignedIn } = useAuth();

  return useQuery({
    queryKey: listScreenQueryKey(listId),
    enabled: enabled && Boolean(isSignedIn) && Boolean(listId),
    retry: (failureCount, error) =>
      !isFinalListError(listErrorCode(error)) && failureCount < 2,
    queryFn: async () => {
      const token = await getToken();
      if (!token || !listId) {
        throw new Error("Missing auth token or list id");
      }
      return getShoppingList(token, listId, { allowArchived: true });
    },
  });
}
