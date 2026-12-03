/**
 * Session state of the Start guide, read by other one-time prompts so only one
 * thing asks for attention at a time ("Co nowego" waits for the guide).
 *
 * - `checking`: the app just started and Start has not decided yet. Falls back
 *   to `idle` after a few seconds when Start never opens (sign-in, a deep link).
 * - `showing`: the guide is on screen.
 * - `idle`: no guide now.
 */
export type TourStatus = "checking" | "showing" | "idle";

const CHECKING_FALLBACK_MS = 5000;

let status: TourStatus = "checking";
let replayRequested = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getTourStatus(): TourStatus {
  return status;
}

export function setTourStatus(next: TourStatus) {
  if (status === next) return;
  status = next;
  emit();
}

export function subscribeTourStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the guide is deciding or on screen. */
export function getTourBusy(): boolean {
  return status !== "idle";
}

/** Profil › Pomoc › "Pokaż przewodnik": Start plays the guide once more. */
export function requestHomeTourReplay() {
  replayRequested = true;
  emit();
}

export function getHomeTourReplayRequested(): boolean {
  return replayRequested;
}

export function clearHomeTourReplay() {
  if (!replayRequested) return;
  replayRequested = false;
  emit();
}

setTimeout(() => {
  if (status === "checking") setTourStatus("idle");
}, CHECKING_FALLBACK_MS);
