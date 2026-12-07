import type { MissingCarryOverPlace } from "@shared/analytics/events";

import { Analytics } from "@/lib/analytics";

import type { CarryOverResult } from "./schemas";

export type CarryOverRole = "shopper" | "member" | "unknown";

export function carryOverShown(input: {
  workspaceId: string;
  sourceListId: string;
  place: MissingCarryOverPlace;
}): void {
  Analytics.track("missing_carry_over_shown", {
    workspace_id: input.workspaceId,
    list_id: input.sourceListId,
    place: input.place,
  });
}

/** A new target list is a new list too: `list_created` with path `carry_over`. */
export function carryOverDone(input: {
  workspaceId: string;
  sourceListId: string;
  place: MissingCarryOverPlace;
  role: CarryOverRole;
  unselectedCount: number;
  result: CarryOverResult;
}): void {
  if (input.result.status !== "added") return;
  Analytics.track("missing_carry_over_done", {
    workspace_id: input.workspaceId,
    list_id: input.sourceListId,
    place: input.place,
    target: input.result.carryOver.createdNew ? "new" : "existing",
    item_count: input.result.addedCount,
    unselected_count: input.unselectedCount,
    role: input.role,
  });
  if (input.result.carryOver.createdNew) {
    Analytics.track("list_created", {
      workspace_id: input.workspaceId,
      list_id: input.result.list.id,
      path: "carry_over",
    });
  }
}
