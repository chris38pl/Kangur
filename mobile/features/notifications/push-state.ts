import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { Platform } from "react-native";

import { Analytics } from "@/lib/analytics";
import type { PushPermissionPlace } from "@shared/analytics/events";

import {
  PUSH_ANSWERS_STORAGE_KEY,
  parsePushAnswers,
  recordSystemAsk,
  serializePushAnswers,
  type PushAskState,
  type PushDevice,
  type PushPermission,
} from "./push-ask";
import { describePushFailure } from "./push-error";
import { askForPushPermission, readPushPermission } from "./push-permission";
import { reportPushFailure } from "./push-report";

/**
 * Shared state of the Home card, the quiet line and push registration.
 * The permission is read when the app starts and again on every return to
 * the app (usePushRegistration), so a switch flipped in the system settings
 * shows at once.
 */

export const PUSH_PERMISSION_QUERY_KEY = ["push-permission"] as const;
export const PUSH_ANSWERS_QUERY_KEY = ["push-answers"] as const;

export const PUSH_DEVICE: PushDevice = {
  platformOS: Platform.OS,
  androidApiLevel: Platform.OS === "android" ? Number(Platform.Version) : null,
};

async function readPermissionOrReport(): Promise<PushPermission> {
  try {
    return await readPushPermission();
  } catch (error) {
    // Without the permission there is no card, no line and no registration.
    reportPushFailure(describePushFailure("permission", error));
    throw error;
  }
}

export function usePushPermission(enabled = true) {
  return useQuery<PushPermission>({
    queryKey: PUSH_PERMISSION_QUERY_KEY,
    queryFn: readPermissionOrReport,
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

export function refreshPushPermission(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: PUSH_PERMISSION_QUERY_KEY });
}

export type StoredPushAnswers = {
  answers: PushAskState;
  /** When the answers were read: the 30-day wait counts from here. */
  readAtMs: number;
};

async function readPushAnswers(): Promise<StoredPushAnswers> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(PUSH_ANSWERS_STORAGE_KEY);
  } catch {
    // Unreadable storage counts as no answers.
  }
  return { answers: parsePushAnswers(raw), readAtMs: Date.now() };
}

export function usePushAnswers(enabled = true) {
  return useQuery<StoredPushAnswers>({
    queryKey: PUSH_ANSWERS_QUERY_KEY,
    queryFn: readPushAnswers,
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

/** Changes the answers from their latest value (cache first, then storage). */
export async function updatePushAnswers(
  queryClient: QueryClient,
  update: (answers: PushAskState) => PushAskState,
): Promise<void> {
  const current =
    queryClient.getQueryData<StoredPushAnswers>(PUSH_ANSWERS_QUERY_KEY)?.answers ??
    (await readPushAnswers()).answers;
  const next = update(current);
  queryClient.setQueryData<StoredPushAnswers>(PUSH_ANSWERS_QUERY_KEY, {
    answers: next,
    readAtMs: Date.now(),
  });
  try {
    await AsyncStorage.setItem(PUSH_ANSWERS_STORAGE_KEY, serializePushAnswers(next));
  } catch {
    // Best effort: the card stays hidden for this run anyway.
  }
}

/**
 * Shows the system dialog (call only after the person tapped "Turn on") and
 * keeps the answer. The dialog is counted first, so a dialog closed without
 * an answer still counts (push-ask.ts, ANDROID_SYSTEM_DIALOG_LIMIT).
 */
export async function askSystemForPush(
  queryClient: QueryClient,
  place: PushPermissionPlace,
): Promise<PushPermission> {
  await updatePushAnswers(queryClient, recordSystemAsk);
  const permission = await askForPushPermission();
  queryClient.setQueryData(PUSH_PERMISSION_QUERY_KEY, permission);
  if (Platform.OS === "ios" || Platform.OS === "android") {
    Analytics.track("push_permission_result", {
      status: permission.status,
      can_ask_again: permission.canAskAgain,
      place,
      platform: Platform.OS,
    });
  }
  return permission;
}
