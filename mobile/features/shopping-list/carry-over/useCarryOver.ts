import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataSyncEngine } from "@/features/data-sync-engine";
import { shoppingItemsQueryPrefix } from "@/features/shopping-item/query-keys";
import type { ShoppingList } from "@/features/shopping-list/schemas";

import { carryOverMissing, getCarryOver } from "./api";
import type { CarryOverTargetChoice } from "./carry-over-logic";
import type { CarryOverResult, CarryOverState } from "./schemas";

export function carryOverQueryKey(listId: string) {
  return ["carry-over", listId] as const;
}

/** How long the button waits for this list's queued ticks, so the server sees "Nie było". */
const SEND_TICKS_FIRST_TIMEOUT_MS = 5_000;

/** No signal: the offer says "Dodasz to później z Historii" instead of failing. */
export class CarryOverOfflineError extends Error {
  constructor() {
    super("Offline");
    this.name = "CarryOverOfflineError";
  }
}

/** Has anyone added the missing products of this list somewhere yet? */
export function useCarryOverState(listId: string | null, enabled = true) {
  const { getToken, isSignedIn } = useAuth();

  return useQuery({
    queryKey: listId ? carryOverQueryKey(listId) : ["carry-over", null],
    enabled: enabled && Boolean(isSignedIn) && Boolean(listId),
    queryFn: async (): Promise<CarryOverState> => {
      const token = await getToken();
      if (!token || !listId) throw new Error("Missing auth token or list id");
      return getCarryOver(token, listId);
    },
  });
}

export function useCarryOverMissing(input: {
  sourceListId: string;
  workspaceId: string | null | undefined;
}) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (args: {
      itemIds: string[];
      target: CarryOverTargetChoice;
    }): Promise<CarryOverResult> => {
      if (!DataSyncEngine.isOnline()) throw new CarryOverOfflineError();
      // Ticks of this trip still in the queue go first: the server picks by status.
      const stillQueued = await DataSyncEngine.drain(input.sourceListId, {
        timeoutMs: SEND_TICKS_FIRST_TIMEOUT_MS,
      });
      if (stillQueued > 0 || !DataSyncEngine.isOnline()) {
        throw new CarryOverOfflineError();
      }
      const token = await getToken();
      if (!token) throw new Error("Missing auth token");
      return carryOverMissing(token, input.sourceListId, {
        itemIds: args.itemIds,
        target:
          args.target.kind === "new"
            ? { kind: "new", name: args.target.name }
            : { kind: "list", listId: args.target.listId },
      });
    },
    onSuccess: (result) => {
      queryClient.setQueryData<CarryOverState>(
        carryOverQueryKey(input.sourceListId),
        { carryOver: result.carryOver },
      );
      const workspaceId = input.workspaceId ?? result.list.workspaceId;
      if (result.status === "added" && result.list.status === "active") {
        // Home shows the new or longer list at once; the refetch below corrects the rest.
        queryClient.setQueryData<ShoppingList[]>(
          ["shopping-lists", workspaceId],
          (prev) => {
            if (!prev) return prev;
            const others = prev.filter((list) => list.id !== result.list.id);
            return [result.list, ...others];
          },
        );
      }
      void queryClient.invalidateQueries({ queryKey: ["shopping-lists", workspaceId] });
      void queryClient.invalidateQueries({
        queryKey: ["shopping-lists-history", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: shoppingItemsQueryPrefix(result.list.id),
      });
    },
  });
}
