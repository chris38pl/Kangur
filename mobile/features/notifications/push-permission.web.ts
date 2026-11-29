import type { PushPermission } from "./push-ask";

/**
 * Web: no system push permission. Keeps expo-notifications out of the browser
 * bundle; the card and the quiet line stay hidden off the phone anyway.
 */
const NO_PUSH: PushPermission = { status: "denied", canAskAgain: false };

export async function ensureAndroidChannel(): Promise<void> {}

export async function readPushPermission(): Promise<PushPermission> {
  return NO_PUSH;
}

export async function askForPushPermission(): Promise<PushPermission> {
  return NO_PUSH;
}

export async function openSystemNotificationSettings(): Promise<void> {}
