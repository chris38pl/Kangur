import { getShoppingCategoryIcon } from "@shared/shopping-categories";
import { useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { brand, colors, radius, spacing } from "@/design-system/tokens";
import { useMe } from "@/features/auth/useMe";
import { useShoppingItems } from "@/features/shopping-item/useShoppingItems";
import { useShoppingLists } from "@/features/shopping-list/useShoppingLists";

import {
  carryOverCandidates,
  defaultCarryOverTarget,
  describeCarryOver,
} from "./carry-over-logic";
import { MissingGlyph, PlusGlyph } from "./carry-over-glyphs";
import { carryOverDone, carryOverShown } from "./carry-over-telemetry";
import { CarryOverDoneCard } from "./missing-carry-over-card";
import { CarryOverOfflineError, useCarryOverMissing, useCarryOverState } from "./useCarryOver";
import { useIsOnline } from "./useIsOnline";

/** Each colour with its dark-theme twin. */
const MISSING_BG = { light: "#FDF2F2", dark: "#2E2228" } as const;
const MISSING_BORDER = { light: "#FCE4E4", dark: "#4A2F36" } as const;
const CHIP_BORDER = { light: "#F3D6D6", dark: "#5A3A40" } as const;
const DARK_GREEN = { light: "#1E7F6E", dark: brand.primaryLight } as const;

type Props = {
  sourceListId: string;
  workspaceId: string | null | undefined;
  onOpenList: (listId: string) => void;
};

/**
 * S1 on the "shopping finished" screen of a household member: what was missing, and one button
 * that adds all of it to the default list. Picking and another list are on the summary.
 */
export function MissingCarryOverQuick({ sourceListId, workspaceId, onOpenList }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const me = useMe();
  const online = useIsOnline();
  // The list may still be open (the shopper has not tapped "Gotowe" yet) or already finished.
  const itemsQuery = useShoppingItems(sourceListId, true, { allowArchived: true });
  const stateQuery = useCarryOverState(sourceListId);
  const listsQuery = useShoppingLists(workspaceId ?? null);
  const mutation = useCarryOverMissing({ sourceListId, workspaceId });

  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);
  const { missing } = useMemo(() => carryOverCandidates(items), [items]);
  const target = defaultCarryOverTarget(
    listsQuery.data ?? [],
    sourceListId,
    t("carryOver.defaultListName"),
  );
  const done = mutation.data?.carryOver ?? stateQuery.data?.carryOver ?? null;

  const showOffer = done === null && missing.length > 0;
  const shownTracked = useRef(false);
  useEffect(() => {
    if (!showOffer || shownTracked.current || !workspaceId) return;
    shownTracked.current = true;
    carryOverShown({ workspaceId, sourceListId, place: "notification" });
  }, [showOffer, workspaceId, sourceListId]);

  if (done) {
    const view = describeCarryOver(done, me.data?.id, t("name.fallback"));
    return (
      <CarryOverDoneCard
        title={view.byMe ? t("carryOver.doneTitle") : t("carryOver.doneByOther", { name: view.actorName })}
        listName={t("carryOver.quoted", { name: view.listName })}
        detail={
          view.itemCount === 0
            ? t("carryOver.allAlreadyThere")
            : t("notifications.productCount", { count: view.itemCount })
        }
        onOpen={view.canOpen ? () => onOpenList(view.listId) : null}
      />
    );
  }

  if (!showOffer) return null;

  const offline = !online || mutation.error instanceof CarryOverOfflineError;
  const failed = mutation.isError && !offline;

  const onAdd = () => {
    if (mutation.isPending) return;
    mutation.mutate(
      { itemIds: missing.map((item) => item.id), target },
      {
        onSuccess: (result) => {
          if (!workspaceId) return;
          carryOverDone({
            workspaceId,
            sourceListId,
            place: "notification",
            role: "member",
            unselectedCount: 0,
            result,
          });
        },
      },
    );
  };

  return (
    <View
      style={{
        backgroundColor: MISSING_BG[scheme],
        borderWidth: 1,
        borderColor: MISSING_BORDER[scheme],
        borderRadius: radius.xl,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
        <MissingGlyph size={22} />
        <Text style={{ flex: 1, fontSize: 15.5, lineHeight: 22, fontWeight: "600", color: theme.text }}>
          {t("shoppingMode.unavailableSection")}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
        {missing.map((item) => (
          <View
            key={item.id}
            style={{
              minHeight: 34,
              paddingHorizontal: spacing[3],
              borderRadius: radius.full,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: CHIP_BORDER[scheme],
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 14 }}>{getShoppingCategoryIcon(item.category)}</Text>
            <Text style={{ fontSize: 14, fontWeight: "500", color: theme.text }}>{item.name}</Text>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={
          target.kind === "new"
            ? `${t("carryOver.toNewList")} ${t("carryOver.quoted", { name: target.name })}`
            : `${t("carryOver.toList")} ${t("carryOver.quoted", { name: target.name })}`
        }
        accessibilityState={{ disabled: offline || mutation.isPending }}
        disabled={offline || mutation.isPending}
        onPress={onAdd}
        style={{
          minHeight: 44,
          borderRadius: radius.full,
          backgroundColor: theme.accent,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: spacing[2],
          opacity: offline ? 0.55 : 1,
        }}
      >
        {mutation.isPending ? (
          <ActivityIndicator color={DARK_GREEN[scheme]} />
        ) : (
          <>
            <PlusGlyph size={17} color={DARK_GREEN[scheme]} />
            <Text style={{ fontSize: 15, fontWeight: "600", color: DARK_GREEN[scheme] }}>
              {t("carryOver.addToList")}
            </Text>
          </>
        )}
      </Pressable>
      <Text style={{ fontSize: 12.5, lineHeight: 18, color: failed ? theme.danger : theme.textBody, textAlign: "center" }}>
        {offline
          ? t("carryOver.offline")
          : failed
            ? t("carryOver.failed")
            : `${target.kind === "new" ? t("carryOver.toNewList") : t("carryOver.toList")} ${t("carryOver.quoted", { name: target.name })}`}
      </Text>
    </View>
  );
}
