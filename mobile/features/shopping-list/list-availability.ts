/**
 * What a screen that opens a list shows, from the server's answer about the list.
 *
 * A list that is gone (deleted, or this person left its household) answers NOT_FOUND;
 * one past the Free history limit answers HISTORY_LIMIT_EXCEEDED. Both are final: no
 * retry, and the screen says so at once. Since 1.0.4 the list screen waited for products
 * it never asked for after such an answer, so it showed a skeleton forever (owner,
 * 8 XII 2026: a list deleted right after its "new list" notification).
 * Pure: tests run on plain Node.
 */

export type ListAvailability = "loading" | "ready" | "gone" | "locked" | "failed";

/** Asking again cannot change these answers. */
export function isFinalListError(code: string | null | undefined): boolean {
  return code === "NOT_FOUND" || code === "HISTORY_LIMIT_EXCEEDED";
}

export function listAvailability(input: {
  /** TanStack Query status of the list. */
  status: "pending" | "error" | "success";
  /** ApiClientError code of the list's last error, null for none or another error. */
  errorCode: string | null;
  /** The list is on screen (fetched now or earlier). */
  hasList: boolean;
  /** Products not fetched yet. */
  itemsPending: boolean;
}): ListAvailability {
  if (input.status === "error") {
    if (input.errorCode === "NOT_FOUND") return "gone";
    if (input.errorCode === "HISTORY_LIMIT_EXCEEDED") return "locked";
    // A refresh failed while the list is already on screen: keep showing it.
    if (!input.hasList) return "failed";
  }
  if (!input.hasList) return "loading";
  return input.itemsPending ? "loading" : "ready";
}
