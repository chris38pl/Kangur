/**
 * "Finish shopping" shows only when every item is ticked on the phone, so an
 * item still pending on the server is a tick on its way. App 1.0.9 and older
 * send the household notification right after the last ticks (1 XII 2026:
 * "8 of 11" while all 11 were bought). The server waits a little for them
 * before it counts.
 *
 * Pure: the caller passes the count. Relative imports only, so the unit test
 * runs with node --experimental-strip-types.
 */

export const WAIT_FOR_TICKS_TIMEOUT_MS = 6_000;
export const WAIT_FOR_TICKS_STEP_MS = 400;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Resolves with the last pending count: 0 once every tick arrived, more when
 * the time ran out (someone added an item the shopper never saw, or a tick is
 * stuck on a weak signal). Never throws on a slow count; a failed count ends
 * the wait.
 */
export async function waitUntilNoPendingItems(input: {
  countPending: () => Promise<number>;
  timeoutMs?: number;
  stepMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}): Promise<number> {
  const timeoutMs = input.timeoutMs ?? WAIT_FOR_TICKS_TIMEOUT_MS;
  const stepMs = input.stepMs ?? WAIT_FOR_TICKS_STEP_MS;
  const sleep = input.sleep ?? defaultSleep;
  const now = input.now ?? Date.now;
  const deadline = now() + timeoutMs;

  let pending: number;
  try {
    pending = await input.countPending();
  } catch {
    return 0;
  }
  while (pending > 0 && now() + stepMs <= deadline) {
    await sleep(stepMs);
    try {
      pending = await input.countPending();
    } catch {
      return pending;
    }
  }
  return pending;
}
