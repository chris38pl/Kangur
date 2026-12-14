/**
 * "Propozycja z historii": which products are left out of the new list.
 * Everything starts picked. "Zaznacz wszystko" and "Odznacz wszystko" act
 * on the whole proposal at once (owner chose variant A, 14 XII 2026).
 * The sets hold the ids that are left out, as the sheet always did.
 */

export function toggleExcluded(
  excluded: ReadonlySet<string>,
  id: string,
): Set<string> {
  const next = new Set(excluded);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** "Zaznacz wszystko": nothing is left out. */
export function selectAll(): Set<string> {
  return new Set();
}

/** "Odznacz wszystko": every product is left out. */
export function deselectAll(ids: readonly string[]): Set<string> {
  return new Set(ids);
}

export type SelectionCounts = {
  selected: number;
  total: number;
  /** "Zaznacz wszystko" would change something. */
  canSelectAll: boolean;
  /** "Odznacz wszystko" would change something. */
  canDeselectAll: boolean;
};

/** Counts only the products shown now; an id from an older proposal is ignored. */
export function selectionCounts(
  ids: readonly string[],
  excluded: ReadonlySet<string>,
): SelectionCounts {
  const selected = ids.filter((id) => !excluded.has(id)).length;
  return {
    selected,
    total: ids.length,
    canSelectAll: selected < ids.length,
    canDeselectAll: selected > 0,
  };
}
