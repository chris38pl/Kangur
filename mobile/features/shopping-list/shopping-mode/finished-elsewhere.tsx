import { useAuth } from "@clerk/clerk-expo";
import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { FeedbackSheet } from "@/components/feedback-sheet";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { listNotifications } from "@/features/notifications/api";
import { NOTIFICATIONS_QUERY_KEY } from "@/features/notifications/useNotifications";
import { getShoppingList } from "@/features/shopping-list/api";
import { ShoppingSession } from "@/features/shopping-list/session/shopping-session";
import { listErrorCode } from "@/features/shopping-list/useListForScreen";
import { finishTask, finishTaskAndOpen } from "@/lib/navigation";

import { AutoFinish } from "./auto-finish";
import { finishActorFromNotifications } from "./finish-trip-logic";

type Notice = { actorName: string | null };

function finishingHere(listId: string): boolean {
  const state = ShoppingSession.get(listId)?.state;
  return state === "FINISHING" || state === "ENDED";
}

/**
 * Two people shop the same list and the other one finished the trip (app 1.0.11):
 * the list is archived, so this phone's list, products and events answer NOT_FOUND.
 * Shopping mode then says "Kasia: zakupy zakończone" instead of failing quietly.
 * Only on the screen in front, and never for the trip this phone finished itself.
 */
export function useFinishedElsewhere(
  listId: string,
  options: {
    /** Errors of the screen's list and products queries. */
    errors: readonly unknown[];
    /** Lets the screen go without its "leave shopping?" question. */
    beforeLeave?: () => void;
  },
): {
  notice: Notice | null;
  /** Ask the server whether the list was finished (realtime saw NOT_FOUND). */
  check: () => void;
  openSummary: () => void;
  close: () => void;
} {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const isFocused = useIsFocused();
  const [notice, setNotice] = useState<Notice | null>(null);
  const checkingRef = useRef(false);
  const beforeLeaveRef = useRef(options.beforeLeave);
  beforeLeaveRef.current = options.beforeLeave;

  const check = useCallback(() => {
    if (!isFocused || notice || checkingRef.current) return;
    if (finishingHere(listId)) return;
    checkingRef.current = true;
    void (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const list = await getShoppingList(token, listId, {
          allowArchived: true,
        });
        if (list.status !== "archived" || finishingHere(listId)) return;
        AutoFinish.cancel(listId);
        let actorName: string | null = null;
        try {
          const data = await queryClient.fetchQuery({
            queryKey: NOTIFICATIONS_QUERY_KEY,
            queryFn: () => listNotifications(token),
            staleTime: 0,
          });
          actorName = finishActorFromNotifications(
            data.notifications,
            listId,
            Date.now(),
          );
        } catch {
          // No name: the notice says "Zakupy są już zakończone".
        }
        setNotice({ actorName });
      } catch (error) {
        // Deleted, left the household, or offline: the screen stays as it is.
        console.info("[shopping]", "FinishedElsewhereCheckSkipped", error);
      } finally {
        checkingRef.current = false;
      }
    })();
  }, [getToken, isFocused, listId, notice, queryClient]);

  const notFound = options.errors.some(
    (error) => listErrorCode(error) === "NOT_FOUND",
  );
  useEffect(() => {
    if (notFound && isFocused) check();
  }, [notFound, isFocused, check]);

  const leave = useCallback(
    (href?: Href) => {
      setNotice(null);
      AutoFinish.cancel(listId);
      beforeLeaveRef.current?.();
      // This phone's part of the trip is over: nothing left to send for the list.
      void ShoppingSession.discard(listId);
      void queryClient.invalidateQueries({ queryKey: ["shopping-lists"] });
      void queryClient.invalidateQueries({
        queryKey: ["shopping-sessions", "resumable"],
      });
      if (href) finishTaskAndOpen(href);
      else finishTask();
    },
    [listId, queryClient],
  );

  const openSummary = useCallback(() => {
    const q = new URLSearchParams({ viewer: "1" });
    const actorName = notice?.actorName;
    if (actorName) q.set("actor", actorName);
    leave(`/list/${listId}/shop/finish?${q.toString()}` as Href);
  }, [leave, listId, notice]);

  const close = useCallback(() => leave(), [leave]);

  return {
    notice: isFocused ? notice : null,
    check,
    openSummary,
    close,
  };
}

/** "Kasia: zakupy zakończone. Lista jest już w Zakończonych." */
export function FinishedElsewhereSheet({
  notice,
  onSummary,
  onClose,
}: {
  notice: Notice | null;
  onSummary: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const brandAssets = useBrandAssets();

  return (
    <FeedbackSheet
      visible={notice !== null}
      image={brandAssets.shoppingFinished}
      imageWidth={140}
      imageHeight={128}
      title={
        notice?.actorName
          ? t("shoppingMode.finishedBy", { name: notice.actorName })
          : t("shoppingMode.finishedElsewhereTitle")
      }
      body={t("shoppingMode.finishedElsewhereBody")}
      primaryLabel={t("shoppingMode.finishedElsewhereSummary")}
      onPrimary={onSummary}
      secondaryLabel={t("shoppingMode.finishedElsewhereClose")}
      onSecondary={onClose}
    />
  );
}
