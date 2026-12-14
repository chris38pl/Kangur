import type { QueryClient } from "@tanstack/react-query";

import { shoppingItemsQueryKey } from "@/features/shopping-item/query-keys";
import type { ShoppingItem } from "@/features/shopping-item/schemas";
import type { ShoppingList } from "@/features/shopping-list/schemas";
import { ShoppingSession } from "@/features/shopping-list/session/shopping-session";
import { Analytics } from "@/lib/analytics";
import { shoppingFinishedProps } from "@/lib/analytics/product-events";
import { openTask } from "@/lib/navigation";

import { AutoFinish } from "./auto-finish";
import {
  everythingTicked,
  finishTriggerFor,
  finishedTripCounts,
  openItems,
} from "./finish-trip-logic";

const finishing = new Set<string>();

/**
 * Call right after this phone ticked a product (cache already patched): the last
 * tick starts the countdown, an untick stops it. Only the phone that ticked the
 * last product finishes the trip (owner, 14 XII 2026).
 */
export function afterOwnTick(listId: string, queryClient: QueryClient): void {
  const items =
    queryClient.getQueryData<ShoppingItem[]>(
      shoppingItemsQueryKey(listId, "active"),
    ) ?? [];
  if (everythingTicked(items)) {
    AutoFinish.start(listId, () => {
      void finishShoppingTrip({ listId, queryClient, auto: true });
    });
  } else {
    AutoFinish.cancel(listId);
  }
}

/**
 * End the shopping trip now (app 1.0.11): from the countdown, from "Zakończ zakupy"
 * with everything ticked, or from the bar with products still open.
 * - Open products become "Nie było" (owner, 14 XII 2026: variant S1).
 * - The list goes to History at once, not on "Gotowe": the finish is queued behind
 *   this trip's ticks, and the server sends "Zakupy zakończone" with it.
 * - The summary opens right away and reads the list as finished.
 */
export async function finishShoppingTrip(input: {
  listId: string;
  queryClient: QueryClient;
  /** The countdown ended it, not a tap. */
  auto?: boolean;
}): Promise<void> {
  const { listId, queryClient } = input;
  if (finishing.has(listId)) return;
  finishing.add(listId);
  AutoFinish.cancel(listId);

  try {
    const activeItemsKey = shoppingItemsQueryKey(listId, "active");
    const items = queryClient.getQueryData<ShoppingItem[]>(activeItemsKey) ?? [];
    const open = openItems(items);
    const counts = finishedTripCounts(items);

    if (open.length > 0) {
      const openIds = new Set(open.map((item) => item.id));
      queryClient.setQueryData<ShoppingItem[]>(
        activeItemsKey,
        (prev) =>
          prev?.map((item) =>
            openIds.has(item.id) ? { ...item, status: "unavailable" } : item,
          ) ?? prev,
      );
      for (const item of open) {
        await ShoppingSession.setItemStatus(listId, {
          itemId: item.id,
          status: "unavailable",
        });
      }
    }

    // The summary reads the finished list (History), so a refresh cannot lose it.
    const list = queryClient.getQueryData<ShoppingList>([
      "shopping-list",
      listId,
      "active",
    ]);
    if (list) {
      queryClient.setQueryData<ShoppingList>(
        ["shopping-list", listId, "archived"],
        { ...list, status: "archived" },
      );
    }
    queryClient.setQueryData(
      shoppingItemsQueryKey(listId, "archived"),
      queryClient.getQueryData<ShoppingItem[]>(activeItemsKey),
    );

    const snapshot = ShoppingSession.get(listId);
    const workspaceId = snapshot?.workspaceId || list?.workspaceId;
    const startedMs = snapshot?.startedAt
      ? new Date(snapshot.startedAt).getTime()
      : Date.now();

    await ShoppingSession.finish(listId, {
      unavailableCount: counts.unavailableCount,
      waitForDelivery: false,
    });

    if (workspaceId) {
      Analytics.track(
        "shopping_finished",
        shoppingFinishedProps({
          workspaceId,
          listId,
          itemCount: counts.itemCount,
          durationSec: Math.max(0, Math.round((Date.now() - startedMs) / 1000)),
          unavailableCount: counts.unavailableCount,
          boughtCount: counts.boughtCount,
          trigger: finishTriggerFor({
            auto: input.auto === true,
            openCount: counts.openCount,
          }),
          openCount: counts.openCount,
        }),
      );
      // Home drops the list now; the queued finish refreshes it when it lands.
      queryClient.setQueryData(
        ["shopping-lists", workspaceId],
        (prev: { id: string }[] | undefined) =>
          prev?.filter((l) => l.id !== listId) ?? prev,
      );
    }
    void queryClient.invalidateQueries({
      queryKey: ["shopping-sessions", "resumable"],
    });

    openTask(`/list/${listId}/shop/finish`);
  } catch (error) {
    // The summary did not open: the shopper stays in shopping mode and can tap again.
    console.info("[shopping]", "FinishTripFailed", error);
  } finally {
    finishing.delete(listId);
  }
}
