import type { ShoppingList } from "@prisma/client";

import type { HistoryListDTO } from "./schemas";
import { toShoppingListDto } from "./toShoppingListDto";

/** Enough for one line in the History menu. */
const UNAVAILABLE_NAMES_TAKE = 5;

export function toHistoryListDto(
  list: ShoppingList & {
    itemCount?: number;
    itemNames?: string[];
    previewItems: HistoryListDTO["previewItems"];
    /** All products marked "Nie było", in list order. */
    unavailableNames?: string[];
  },
): HistoryListDTO {
  const unavailable = list.unavailableNames ?? [];
  return {
    ...toShoppingListDto(list),
    previewItems: list.previewItems,
    unavailableCount: unavailable.length,
    unavailableNames: unavailable.slice(0, UNAVAILABLE_NAMES_TAKE),
  };
}
