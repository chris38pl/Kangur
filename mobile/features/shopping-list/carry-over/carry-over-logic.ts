/**
 * "Nie było" after shopping (1.0.11): what the offer shows, what is picked, where it goes.
 * Pure: no React Native, so tests run on plain Node.
 */

export type CarryOverItem = {
  id: string;
  name: string;
  status: "pending" | "bought" | "unavailable" | "removed";
};

export type CarryOverList = {
  id: string;
  name: string;
  status: "active" | "archived" | "deleted";
};

export type CarryOverTargetChoice =
  | { kind: "new"; name: string }
  | { kind: "list"; listId: string; name: string };

/** Same rule as the server: trimmed, one space, lower case. */
export function carryOverNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** "Nie było" first, then products nobody ticked. Bought and removed never show. */
export function carryOverCandidates<T extends CarryOverItem>(
  items: readonly T[],
): { missing: T[]; unticked: T[] } {
  return {
    missing: items.filter((item) => item.status === "unavailable"),
    unticked: items.filter((item) => item.status === "pending"),
  };
}

/** Every "Nie było" product is picked at the start; unticked ones are not. */
export function initialCarryOverSelection(
  items: readonly CarryOverItem[],
): Set<string> {
  return new Set(carryOverCandidates(items).missing.map((item) => item.id));
}

export function toggleCarryOverItem(
  selected: ReadonlySet<string>,
  id: string,
): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Picked products in the order the offer shows them. */
export function pickedCarryOverItems<T extends CarryOverItem>(
  items: readonly T[],
  selected: ReadonlySet<string>,
): T[] {
  const { missing, unticked } = carryOverCandidates(items);
  return [...missing, ...unticked].filter((item) => selected.has(item.id));
}

/** Offered but left out, for analytics. */
export function unselectedCarryOverCount(
  items: readonly CarryOverItem[],
  selected: ReadonlySet<string>,
): number {
  const { missing, unticked } = carryOverCandidates(items);
  return [...missing, ...unticked].filter((item) => !selected.has(item.id)).length;
}

/** Open lists of the space the products can go to; never the finished list itself. */
export function openCarryOverTargets<T extends CarryOverList>(
  lists: readonly T[],
  sourceListId: string,
): T[] {
  return lists.filter((list) => list.status === "active" && list.id !== sourceListId);
}

/**
 * A new list with the default name ("Do dokupienia"), unless an open list of that name is
 * already there: then the products go to it, so the lists do not multiply.
 */
export function defaultCarryOverTarget(
  lists: readonly CarryOverList[],
  sourceListId: string,
  defaultName: string,
): CarryOverTargetChoice {
  const key = carryOverNameKey(defaultName);
  const same = openCarryOverTargets(lists, sourceListId).find(
    (list) => carryOverNameKey(list.name) === key,
  );
  if (same) return { kind: "list", listId: same.id, name: same.name };
  return { kind: "new", name: defaultName };
}

/** A picked target that disappeared (finished, deleted) falls back to the default. */
export function keepCarryOverTarget(
  choice: CarryOverTargetChoice | null,
  lists: readonly CarryOverList[],
  sourceListId: string,
  defaultName: string,
): CarryOverTargetChoice {
  if (choice?.kind === "new") return choice;
  if (choice?.kind === "list") {
    const still = openCarryOverTargets(lists, sourceListId).find(
      (list) => list.id === choice.listId,
    );
    if (still) return { kind: "list", listId: still.id, name: still.name };
  }
  return defaultCarryOverTarget(lists, sourceListId, defaultName);
}

export type CarryOverRecord = {
  listId: string;
  listName: string;
  listStatus: "active" | "archived" | "deleted";
  actorUserId: string;
  actorDisplayName: string | null;
  itemCount: number;
};

export type CarryOverDoneView = {
  /** I added them: "Dodane do listy". Someone else: "{{name}} dodał(a) brakujące". */
  byMe: boolean;
  actorName: string;
  listId: string;
  listName: string;
  itemCount: number;
  /** "Otwórz listę" only while the list is open. */
  canOpen: boolean;
};

export function describeCarryOver(
  record: CarryOverRecord,
  myUserId: string | null | undefined,
  fallbackName: string,
): CarryOverDoneView {
  return {
    byMe: myUserId != null && record.actorUserId === myUserId,
    actorName: record.actorDisplayName?.trim() || fallbackName,
    listId: record.listId,
    listName: record.listName,
    itemCount: record.itemCount,
    canOpen: record.listStatus === "active",
  };
}
