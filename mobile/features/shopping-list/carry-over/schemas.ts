import { z } from "zod";

import { ShoppingListSchema } from "@/features/shopping-list/schemas";

/** Where the missing products of a finished list went (backend CarryOverDTO). */
export const CarryOverSchema = z.object({
  listId: z.string(),
  listName: z.string(),
  listEmoji: z.string(),
  listStatus: z.enum(["active", "archived", "deleted"]),
  actorUserId: z.string(),
  actorDisplayName: z.string().nullable(),
  itemCount: z.number().int().nonnegative(),
  createdNew: z.boolean(),
  createdAt: z.string(),
});

export type CarryOver = z.infer<typeof CarryOverSchema>;

export const CarryOverStateSchema = z.object({
  carryOver: CarryOverSchema.nullable(),
});

export type CarryOverState = z.infer<typeof CarryOverStateSchema>;

export const CarryOverResultSchema = z.object({
  status: z.enum(["added", "already"]),
  carryOver: CarryOverSchema,
  list: ShoppingListSchema,
  addedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
});

export type CarryOverResult = z.infer<typeof CarryOverResultSchema>;

export type CarryOverTargetBody =
  | { kind: "new"; name: string }
  | { kind: "list"; listId: string };
