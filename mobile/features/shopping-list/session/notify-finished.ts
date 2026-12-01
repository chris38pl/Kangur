import { DataSyncEngine } from "@/features/data-sync-engine";
import { notifyShoppingFinished } from "@/features/notifications/api";

import { ShoppingSession } from "./shopping-session";

/**
 * How long "Finish shopping" waits for this list's queued ticks before the
 * household hears about it. The server counts bought items when it publishes,
 * so a tick still in the queue would read "8 of 11" (1 XII 2026).
 */
export const SEND_TICKS_FIRST_TIMEOUT_MS = 5_000;

/**
 * Notify workspace that this shopper finished - call only from the actor's
 * "Finish shopping" CTA, never when opening the summary as a viewer.
 * The list's queued changes go first. When they do not get through in time,
 * nothing is sent here: the finish on the summary screen publishes later,
 * after every tick, with the right counts.
 */
export async function notifyFinishedForActiveSession(
  listId: string,
  getToken: () => Promise<string | null>,
  unavailableCount: number,
): Promise<void> {
  const sessionId = ShoppingSession.get(listId)?.serverSessionId;
  if (!sessionId) return;

  const stillQueued = await DataSyncEngine.drain(listId, {
    timeoutMs: SEND_TICKS_FIRST_TIMEOUT_MS,
  });
  if (stillQueued > 0 || !DataSyncEngine.isOnline()) return;

  const token = await getToken();
  if (!token) return;

  try {
    await notifyShoppingFinished(token, listId, sessionId, unavailableCount);
  } catch (error) {
    console.info("[shopping]", "NotifyFinishedFailed", error);
  }
}
