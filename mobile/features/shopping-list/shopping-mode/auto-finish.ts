import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { AUTO_FINISH_DELAY_MS, everythingTicked } from "./finish-trip-logic";

type Countdown = {
  endsAt: number;
  timer: ReturnType<typeof setTimeout>;
  run: () => void;
};

/**
 * The countdown before a trip ends by itself (one per list). It lives outside the
 * screens, so it keeps running when the shopper goes from an aisle back to the
 * categories. Leaving the app ends the trip at once: a phone put away is the
 * forgotten list this is for.
 */
class AutoFinishCountdowns {
  private countdowns = new Map<string, Countdown>();
  private listeners = new Set<() => void>();
  private appStateSub: { remove: () => void } | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const listener of this.listeners) listener();
  }

  endsAt(listId: string): number | null {
    return this.countdowns.get(listId)?.endsAt ?? null;
  }

  start(listId: string, run: () => void, delayMs = AUTO_FINISH_DELAY_MS) {
    this.clear(listId);
    const timer = setTimeout(() => this.fire(listId), delayMs);
    this.countdowns.set(listId, { endsAt: Date.now() + delayMs, timer, run });
    this.watchAppState();
    this.emit();
  }

  cancel(listId: string) {
    if (!this.countdowns.has(listId)) return;
    this.clear(listId);
    this.emit();
  }

  private clear(listId: string) {
    const countdown = this.countdowns.get(listId);
    if (!countdown) return;
    clearTimeout(countdown.timer);
    this.countdowns.delete(listId);
    if (this.countdowns.size === 0) {
      this.appStateSub?.remove();
      this.appStateSub = null;
    }
  }

  private fire(listId: string) {
    const countdown = this.countdowns.get(listId);
    if (!countdown) return;
    this.clear(listId);
    this.emit();
    countdown.run();
  }

  private watchAppState() {
    if (this.appStateSub) return;
    this.appStateSub = AppState.addEventListener("change", (next) => {
      // "inactive" is a pulled-down notification shade on iPhone: keep counting.
      if (next !== "background") return;
      for (const listId of [...this.countdowns.keys()]) this.fire(listId);
    });
  }
}

export const AutoFinish = new AutoFinishCountdowns();

/**
 * Something is open again (unticked here, or added or unticked by someone else):
 * the countdown stops, the trip goes on.
 */
export function useStopAutoFinishWhenOpen(
  listId: string,
  /** Undefined while the products load: that is not "something open". */
  items:
    | readonly { status: "pending" | "bought" | "unavailable" | "removed" }[]
    | undefined,
): void {
  const somethingOpen = items !== undefined && !everythingTicked(items);
  useEffect(() => {
    if (somethingOpen) AutoFinish.cancel(listId);
  }, [somethingOpen, listId]);
}

/** A countdown runs for this list (no ticking: for screens, not the banner). */
export function useAutoFinishRunning(listId: string): boolean {
  return useSyncExternalStore(
    AutoFinish.subscribe,
    () => AutoFinish.endsAt(listId) !== null,
    () => false,
  );
}

/** The running countdown of this list, ticking a few times a second. */
export function useAutoFinishCountdown(listId: string): {
  endsAt: number | null;
  now: number;
} {
  const endsAt = useSyncExternalStore(
    AutoFinish.subscribe,
    () => AutoFinish.endsAt(listId),
    () => null,
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const interval = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(interval);
  }, [endsAt]);

  // Before the first tick `now` may be from an earlier countdown: start full.
  return {
    endsAt,
    now: endsAt === null ? now : Math.max(now, endsAt - AUTO_FINISH_DELAY_MS),
  };
}
