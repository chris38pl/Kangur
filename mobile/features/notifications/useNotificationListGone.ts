import {
  listErrorCode,
  useListForScreen,
} from "@/features/shopping-list/useListForScreen";

/**
 * Is the list a notification leads to gone (deleted, or this person left its household)?
 * The screen then says so instead of "Otwórz listę", which led to an empty list (owner,
 * 8 XII 2026). Same query as the list screen, so an existing list opens warm.
 */
export function useNotificationListGone(listId: string): {
  gone: boolean;
  /** The first answer is on its way (not when offline or signed out). */
  checking: boolean;
} {
  const query = useListForScreen(listId || null, Boolean(listId));
  return {
    gone: query.isError && listErrorCode(query.error) === "NOT_FOUND",
    checking: query.isPending && query.fetchStatus === "fetching",
  };
}
