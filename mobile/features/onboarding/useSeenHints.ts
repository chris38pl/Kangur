import { useAuth } from "@clerk/clerk-expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  type HintName,
  parseSeenHints,
  seenHintsStorageKey,
  withSeenHint,
  withoutSeenHints,
} from "./seen-hints";

const seenHintsQueryKey = (userId: string | null | undefined) =>
  ["seen-hints", userId ?? "signed-out"] as const;

async function readSeenHints(userId: string): Promise<HintName[]> {
  try {
    return parseSeenHints(await AsyncStorage.getItem(seenHintsStorageKey(userId)));
  } catch {
    return [];
  }
}

async function writeSeenHints(userId: string, seen: readonly HintName[]): Promise<void> {
  try {
    await AsyncStorage.setItem(seenHintsStorageKey(userId), JSON.stringify(seen));
  } catch {
    // A failed write only means the tip may show once more.
  }
}

/**
 * Which one-time guide and tips this account has seen on this phone.
 * `isSeen` answers true until storage is read, so nothing flashes on start.
 */
export function useSeenHints() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = seenHintsQueryKey(userId);

  const query = useQuery({
    queryKey,
    queryFn: () => readSeenHints(userId as string),
    enabled: Boolean(userId),
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isSeen = useCallback(
    (name: HintName) => (query.data ? query.data.includes(name) : true),
    [query.data],
  );

  const markSeen = useCallback(
    (name: HintName) => {
      if (!userId) return;
      const key = seenHintsQueryKey(userId);
      const next = withSeenHint(queryClient.getQueryData<HintName[]>(key) ?? [], name);
      queryClient.setQueryData(key, next);
      void writeSeenHints(userId, next);
    },
    [queryClient, userId],
  );

  /** Shows these tips again (Help › "Pokaż przewodnik"). */
  const markUnseen = useCallback(
    (names: readonly HintName[]) => {
      if (!userId) return;
      const key = seenHintsQueryKey(userId);
      const next = withoutSeenHints(queryClient.getQueryData<HintName[]>(key) ?? [], names);
      queryClient.setQueryData(key, next);
      void writeSeenHints(userId, next);
    },
    [queryClient, userId],
  );

  return { ready: query.isSuccess, isSeen, markSeen, markUnseen };
}
