import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, type QueryClient } from "@tanstack/react-query";

import {
  PUSH_ANSWERS_STORAGE_KEY,
  parsePushAnswers,
  serializePushAnswers,
  type PushAskState,
  type PushPermission,
} from "./push-ask";
import { readPushPermission } from "./push-permission";

/**
 * Shared state of the Home card, the quiet line and push registration.
 * The permission is read when the app starts and again on every return to
 * the app (usePushRegistration), so a switch flipped in the system settings
 * shows at once.
 */

export const PUSH_PERMISSION_QUERY_KEY = ["push-permission"] as const;
export const PUSH_ANSWERS_QUERY_KEY = ["push-answers"] as const;

export function usePushPermission(enabled = true) {
  return useQuery<PushPermission>({
    queryKey: PUSH_PERMISSION_QUERY_KEY,
    queryFn: readPushPermission,
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

export function refreshPushPermission(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: PUSH_PERMISSION_QUERY_KEY });
}

export function setPushPermission(
  queryClient: QueryClient,
  permission: PushPermission,
): void {
  queryClient.setQueryData(PUSH_PERMISSION_QUERY_KEY, permission);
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

export async function savePushAnswers(
  queryClient: QueryClient,
  answers: PushAskState,
): Promise<void> {
  queryClient.setQueryData<StoredPushAnswers>(PUSH_ANSWERS_QUERY_KEY, {
    answers,
    readAtMs: Date.now(),
  });
  try {
    await AsyncStorage.setItem(
      PUSH_ANSWERS_STORAGE_KEY,
      serializePushAnswers(answers),
    );
  } catch {
    // Best effort: the card stays hidden for this run anyway.
  }
}
