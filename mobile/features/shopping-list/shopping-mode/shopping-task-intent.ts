import type { Href } from "expo-router";
import { router } from "expo-router";

import { DataSyncEngine } from "@/features/data-sync-engine";
import { ShoppingSession } from "@/features/shopping-list/session/shopping-session";
import { finishTask, finishTaskAndOpen } from "@/lib/navigation";

import { AutoFinish } from "./auto-finish";
import { recordFinishedTripAndMaybeAskForReview } from "./review-prompt";

/**
 * Shopping Task Intent — screens call this; navigation lives here.
 * Session state machine stays in ShoppingSession; Intent owns side effects.
 * Finishing a trip is `finishShoppingTrip` (finish-trip.ts).
 */

/**
 * Leave the summary of a finished trip (app 1.0.11). The list is already in
 * History, so "Gotowe" only closes, or opens the list the missing products went to.
 */
export async function closeFinishedTrip(input: {
  listId: string;
  /** Products bought on this trip (review prompt threshold). */
  boughtCount: number;
  then?: Href;
}): Promise<void> {
  await ShoppingSession.clearEnded(input.listId);
  if (input.then) finishTaskAndOpen(input.then);
  else finishTask();
  void recordFinishedTripAndMaybeAskForReview(input.boughtCount);
}

/**
 * Leave Shopping Task UI without discarding the Session (still resumable).
 * Always land on the list editor — do not use stack back (resume from Home
 * has no list frame underneath).
 */
export function leaveShoppingTask(listId: string): void {
  // Leaving shopping mode is not finishing it: a running countdown stops.
  AutoFinish.cancel(listId);
  // Settled reconcile once on leave (queue idle → one GET).
  DataSyncEngine.reconcileIfSettled(listId);
  router.replace(`/list/${listId}` as never);
}

/** Viewer / post-complete exit — clear Task frames and land on Root. */
export function dismissShoppingTask(): void {
  finishTask();
}
