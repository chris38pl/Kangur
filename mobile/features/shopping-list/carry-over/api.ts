import { apiFetch } from "@/lib/api/client";

import {
  CarryOverResultSchema,
  CarryOverStateSchema,
  type CarryOverResult,
  type CarryOverState,
  type CarryOverTargetBody,
} from "./schemas";

export async function getCarryOver(
  token: string,
  listId: string,
): Promise<CarryOverState> {
  const data = await apiFetch<unknown>(`/api/v1/lists/${listId}/carry-over`, {
    token,
  });
  return CarryOverStateSchema.parse(data);
}

/** Once per finished list: a second call returns status `already` and where they went. */
export async function carryOverMissing(
  token: string,
  listId: string,
  body: { itemIds: string[]; target: CarryOverTargetBody },
): Promise<CarryOverResult> {
  const data = await apiFetch<unknown>(`/api/v1/lists/${listId}/carry-over`, {
    token,
    method: "POST",
    body,
  });
  return CarryOverResultSchema.parse(data);
}
