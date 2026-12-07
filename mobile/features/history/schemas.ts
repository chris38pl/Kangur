import { z } from "zod";

import { ShoppingListSchema } from "@/features/shopping-list/schemas";

/** Same shape as shopping-list preview items (name + category). */
export type HistoryPreviewItem = NonNullable<
  z.infer<typeof ShoppingListSchema>["previewItems"]
>[number];

export const HistoryListSchema = ShoppingListSchema.extend({
  /** Products marked "Nie było" (backend 1.0.11; older backends send none). */
  unavailableCount: z.number().int().nonnegative().default(0),
  /** First few of them, for the History menu. */
  unavailableNames: z.array(z.string()).default([]),
});

export type HistoryList = z.infer<typeof HistoryListSchema>;

export const HistoryListResponseSchema = z.object({
  lists: z.array(HistoryListSchema),
});
