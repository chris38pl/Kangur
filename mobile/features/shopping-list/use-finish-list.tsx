import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useTranslation } from "react-i18next";

import { FeedbackSheet } from "@/components/feedback-sheet";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { Analytics } from "@/lib/analytics";

import { useCloseShoppingList } from "./useShoppingLists";

export type FinishListPlace = "list" | "home" | "history";

/**
 * "Zakończ listę" without shopping (owner, 2 XII 2026): a question first, then
 * the list moves to History with no notification for the household. Used on
 * the list screen and in the menus of Start and Listy.
 */
export function useFinishListFlow({
  workspaceId,
  place,
  onFinished,
}: {
  workspaceId: string | null;
  place: FinishListPlace;
  onFinished?: (listId: string) => void;
}) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const closeList = useCloseShoppingList(workspaceId);
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);

  const requestFinish = useCallback((list: { id: string; name: string }) => {
    setTarget(list);
  }, []);

  const confirm = () => {
    if (!target || closeList.isPending) return;
    const listId = target.id;
    closeList.mutate(listId, {
      onSuccess: () => {
        Analytics.track("list_closed", { place });
        setTarget(null);
        onFinished?.(listId);
      },
      onError: () => {
        setTarget(null);
        Alert.alert(t("list.finishListFailed"));
      },
    });
  };

  const finishDialog = (
    <FeedbackSheet
      visible={target !== null}
      image={brandAssets.shoppingFinished}
      title={t("list.finishListTitle")}
      body={t("list.finishListBody", { name: target?.name ?? "" })}
      primaryLabel={t("list.finishListConfirm")}
      onPrimary={confirm}
      secondaryLabel={t("workspace.cancel")}
      onSecondary={() => setTarget(null)}
      busy={closeList.isPending}
    />
  );

  return { requestFinish, finishDialog, finishing: closeList.isPending };
}
