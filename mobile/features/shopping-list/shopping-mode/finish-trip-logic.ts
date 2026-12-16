/**
 * When a shopping trip ends, and what it ends with (app 1.0.11, owner 14 XII 2026).
 * - Everything ticked ("Kupione" or "Nie było"): the trip ends by itself after a short
 *   countdown with "Cofnij", on the phone that ticked the last product.
 * - Products still open: "Zakończ zakupy" on the bar at the bottom ends the trip anyway,
 *   and every open product becomes "Nie było" (S1), so the summary offers to carry it over.
 * Pure: tests run on plain Node.
 */

export type FinishTrigger = "manual" | "auto" | "manual_open";

/** How long the countdown runs before the trip ends by itself. */
export const AUTO_FINISH_DELAY_MS = 5_000;

type TripItemStatus = "pending" | "bought" | "unavailable" | "removed";

type TripItem = { status: TripItemStatus };

/** Products still on the list (a removed one is gone). */
export function liveItems<T extends TripItem>(items: readonly T[]): T[] {
  return items.filter((item) => item.status !== "removed");
}

/** Products nobody ticked yet. */
export function openItems<T extends TripItem>(items: readonly T[]): T[] {
  return items.filter((item) => item.status === "pending");
}

/** Every product is "Kupione" or "Nie było", and there is at least one. */
export function everythingTicked(items: readonly TripItem[]): boolean {
  const live = liveItems(items);
  return live.length > 0 && live.every((item) => item.status !== "pending");
}

export type TripCounts = {
  itemCount: number;
  boughtCount: number;
  /** "Nie było" after the finish, open products included. */
  unavailableCount: number;
  /** Products that were still open and became "Nie było". */
  openCount: number;
};

/** What the trip ends with: open products count as "Nie było". */
export function finishedTripCounts(items: readonly TripItem[]): TripCounts {
  const live = liveItems(items);
  const openCount = openItems(live).length;
  return {
    itemCount: live.length,
    boughtCount: live.filter((item) => item.status === "bought").length,
    unavailableCount:
      live.filter((item) => item.status === "unavailable").length + openCount,
    openCount,
  };
}

/** Manual finish with products still open is its own kind (analytics). */
export function finishTriggerFor(input: {
  auto: boolean;
  openCount: number;
}): FinishTrigger {
  if (input.auto) return "auto";
  return input.openCount > 0 ? "manual_open" : "manual";
}

type NotificationLike = {
  type: string;
  createdAt: string;
  payload: unknown;
};

/**
 * A finish notification older than this belongs to an earlier trip: a list brought back
 * from History keeps its id, and the quiet nightly cleanup sends none.
 */
export const FINISH_NOTICE_MAX_AGE_MS = 30 * 60 * 1000;

/**
 * Who finished the trip on this list, from the newest recent "Zakupy zakończone"
 * notification. Null when there is none (push turned off, or the list was closed quietly).
 */
export function finishActorFromNotifications(
  notifications: readonly NotificationLike[],
  listId: string,
  now: number,
): string | null {
  let best: { at: string; name: string } | null = null;
  for (const notification of notifications) {
    if (notification.type !== "SHOPPING_FINISHED") continue;
    const at = Date.parse(notification.createdAt);
    if (!Number.isFinite(at) || now - at > FINISH_NOTICE_MAX_AGE_MS) continue;
    const payload = notification.payload as
      | { listId?: unknown; actorDisplayName?: unknown }
      | null
      | undefined;
    if (!payload || payload.listId !== listId) continue;
    const name =
      typeof payload.actorDisplayName === "string"
        ? payload.actorDisplayName.trim()
        : "";
    if (!name) continue;
    if (!best || notification.createdAt > best.at) {
      best = { at: notification.createdAt, name };
    }
  }
  return best?.name ?? null;
}

/** Whole seconds left on the countdown, never below 0 (5, 4, 3, 2, 1). */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** Share of the countdown still left, 1 at the start and 0 at the end. */
export function countdownShare(
  endsAt: number,
  now: number,
  delayMs: number = AUTO_FINISH_DELAY_MS,
): number {
  if (delayMs <= 0) return 0;
  return Math.min(1, Math.max(0, (endsAt - now) / delayMs));
}
