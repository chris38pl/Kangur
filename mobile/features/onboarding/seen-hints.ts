/**
 * One-time guide and tips that a person has already seen (closed, skipped or
 * finished). Kept on this phone only, one record per account: on a new phone
 * they show once more, which is fine (owner's decision, 2 XII 2026). Existing
 * accounts see them too. The `_v1` suffix lets a later guide show again.
 * Pure helpers here; storage and the hook live in useSeenHints.ts.
 */
export const HINTS = {
  homeTour: "home_tour_v1",
  listFirstItem: "list_first_item_v1",
  listStartShopping: "list_start_shopping_v1",
} as const;

export type HintName = (typeof HINTS)[keyof typeof HINTS];

const KNOWN: readonly string[] = Object.values(HINTS);

export function seenHintsStorageKey(userId: string): string {
  return `kangur.hints.v1.${userId}`;
}

/** Stored JSON → known names only, no repeats. Anything broken reads as "nothing seen". */
export function parseSeenHints(raw: string | null | undefined): HintName[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const names = value.filter(
      (item): item is HintName => typeof item === "string" && KNOWN.includes(item),
    );
    return [...new Set(names)];
  } catch {
    return [];
  }
}

export function withSeenHint(seen: readonly HintName[], name: HintName): HintName[] {
  return seen.includes(name) ? [...seen] : [...seen, name];
}

/** "Pokaż przewodnik" in Help: the list tips show again with the guide. */
export const REPLAYED_WITH_GUIDE: readonly HintName[] = [
  HINTS.listFirstItem,
  HINTS.listStartShopping,
];

export function withoutSeenHints(
  seen: readonly HintName[],
  names: readonly HintName[],
): HintName[] {
  return seen.filter((name) => !names.includes(name));
}

/**
 * Tip 4.2 ("Zacznij zakupy"): after the person adds a product and the list
 * has at least three. Not on the first render of a list that already had them.
 */
export function shouldShowStartShoppingTip(input: {
  previousCount: number | null;
  count: number;
  seen: boolean;
  canStartShopping: boolean;
}): boolean {
  if (input.seen || !input.canStartShopping) return false;
  if (input.previousCount === null) return false;
  return input.count > input.previousCount && input.count >= 3;
}
