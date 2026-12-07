/**
 * "Nie było" after shopping (app 1.0.11): which products of a finished list go to the target.
 * Pure: no Prisma, so tests run on plain Node.
 */

export type CarryOverSourceItem = {
  id: string;
  clientId: string | null;
  name: string;
  amount: string | null;
  note: string | null;
  category: string;
  status: "pending" | "bought" | "unavailable" | "removed";
};

export type CarryOverTargetItem = {
  name: string;
  normalizedName: string | null;
};

export type CarryOverPlan<T extends CarryOverSourceItem> = {
  /** In the order of the source list, one per name. */
  add: T[];
  /** Picked products whose name is already on the target, or picked twice. */
  skippedCount: number;
};

/** Only what was not bought can be carried: "Nie było" and products nobody ticked. */
export const CARRY_OVER_STATUSES = ["unavailable", "pending"] as const;

/** Same rule as `normalizedName` on items: trimmed, one space, lower case. */
export function carryOverNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * The app may still hold the clientId of a product added offline, so a picked id matches
 * either the server id or the clientId. Bought and removed products are never carried.
 * A name already on the target (in any state) or picked twice is added once.
 */
export function planCarryOver<T extends CarryOverSourceItem>(input: {
  sourceItems: readonly T[];
  pickedIds: readonly string[];
  targetItems: readonly CarryOverTargetItem[];
}): CarryOverPlan<T> {
  const picked = new Set(input.pickedIds);
  const taken = new Set(
    input.targetItems.map((item) => carryOverNameKey(item.normalizedName ?? item.name)),
  );

  const add: T[] = [];
  let skippedCount = 0;
  for (const item of input.sourceItems) {
    const isPicked = picked.has(item.id) || (item.clientId !== null && picked.has(item.clientId));
    if (!isPicked) continue;
    if (!(CARRY_OVER_STATUSES as readonly string[]).includes(item.status)) continue;

    const key = carryOverNameKey(item.name);
    if (taken.has(key)) {
      skippedCount += 1;
      continue;
    }
    taken.add(key);
    add.push(item);
  }

  return { add, skippedCount };
}
