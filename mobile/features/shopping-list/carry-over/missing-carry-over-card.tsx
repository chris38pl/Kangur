import { getShoppingCategoryIcon } from "@shared/shopping-categories";
import type { MissingCarryOverPlace } from "@shared/analytics/events";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { brand, colors, radius, shadows, spacing } from "@/design-system/tokens";
import { useMe } from "@/features/auth/useMe";
import type { ShoppingItem } from "@/features/shopping-item/schemas";
import { useShoppingLists } from "@/features/shopping-list/useShoppingLists";

import {
  carryOverCandidates,
  describeCarryOver,
  initialCarryOverSelection,
  keepCarryOverTarget,
  openCarryOverTargets,
  pickedCarryOverItems,
  toggleCarryOverItem,
  unselectedCarryOverCount,
  type CarryOverTargetChoice,
} from "./carry-over-logic";
import { MissingGlyph, PickedGlyph, PlusGlyph, UnpickedGlyph } from "./carry-over-glyphs";
import { carryOverDone, carryOverShown, type CarryOverRole } from "./carry-over-telemetry";
import { CarryOverTargetSheet } from "./carry-over-target-sheet";
import type { CarryOver } from "./schemas";
import { CarryOverOfflineError, useCarryOverMissing, useCarryOverState } from "./useCarryOver";
import { useIsOnline } from "./useIsOnline";

/** Each colour with its dark-theme twin. */
const OFFER_BORDER = { light: "#BFE9DF", dark: "#2F5E55" } as const;
const DONE_BG = { light: "#F2FBF8", dark: colors.dark.accent } as const;
const DARK_GREEN = { light: "#1E7F6E", dark: brand.primaryLight } as const;
const LINK_GREEN = { light: "#2E9C88", dark: brand.primaryLight } as const;
const ROW_LINE = { light: "#F0F4F5", dark: colors.dark.border } as const;
const MISSING_BADGE_BG = { light: "#FCE4E4", dark: "#3B2A31" } as const;
const MISSING_BADGE_TEXT = { light: "#B83A3A", dark: "#F2A0A0" } as const;

type Props = {
  sourceListId: string;
  workspaceId: string | null | undefined;
  /** All products of the finished list; the card picks what it offers. */
  items: ShoppingItem[];
  place: MissingCarryOverPlace;
  role: CarryOverRole;
  /** "Otwórz listę". The summary finishes the trip first. */
  onOpenList: (listId: string) => void;
  /** Inside a sheet: no own border and shadow. */
  bare?: boolean;
};

/**
 * Variant A (1.0.11): "Czego nie było" with the products picked, where they go, and one button.
 * After adding (or when someone already did) the same place says where they went.
 */
export function MissingCarryOverCard({
  sourceListId,
  workspaceId,
  items,
  place,
  role,
  onOpenList,
  bare = false,
}: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const me = useMe();
  const online = useIsOnline();
  const stateQuery = useCarryOverState(sourceListId);
  const listsQuery = useShoppingLists(workspaceId ?? null);
  const mutation = useCarryOverMissing({ sourceListId, workspaceId });

  const { missing, unticked } = useMemo(() => carryOverCandidates(items), [items]);
  const [selected, setSelected] = useState<Set<string>>(() => initialCarryOverSelection(items));
  const seeded = useRef(items.length > 0);
  useEffect(() => {
    if (seeded.current || items.length === 0) return;
    seeded.current = true;
    setSelected(initialCarryOverSelection(items));
  }, [items]);

  const defaultName = t("carryOver.defaultListName");
  const lists = listsQuery.data ?? [];
  const [choice, setChoice] = useState<CarryOverTargetChoice | null>(null);
  const target = keepCarryOverTarget(choice, lists, sourceListId, defaultName);
  const [sheetOpen, setSheetOpen] = useState(false);

  const picked = pickedCarryOverItems(items, selected);
  const done: CarryOver | null =
    mutation.data?.carryOver ?? stateQuery.data?.carryOver ?? null;
  const addedNames =
    mutation.data?.status === "added" ? picked.map((item) => item.name) : null;

  const showOffer = done === null && missing.length > 0;
  const shownTracked = useRef(false);
  useEffect(() => {
    if (!showOffer || shownTracked.current || !workspaceId) return;
    shownTracked.current = true;
    carryOverShown({ workspaceId, sourceListId, place });
  }, [showOffer, workspaceId, sourceListId, place]);

  if (done) {
    const view = describeCarryOver(done, me.data?.id, t("name.fallback"));
    const skipped = mutation.data?.status === "added" ? mutation.data.skippedCount : 0;
    return (
      <CarryOverDoneCard
        title={view.byMe ? t("carryOver.doneTitle") : t("carryOver.doneByOther", { name: view.actorName })}
        listName={t("carryOver.quoted", { name: view.listName })}
        detail={
          view.itemCount === 0
            ? t("carryOver.allAlreadyThere")
            : addedNames && addedNames.length > 0 && skipped === 0
              ? addedNames.join(", ")
              : t("notifications.productCount", { count: view.itemCount })
        }
        note={skipped > 0 ? t("carryOver.skipped", { count: skipped }) : null}
        onOpen={view.canOpen ? () => onOpenList(view.listId) : null}
      />
    );
  }

  if (!showOffer) return null;

  const onAdd = () => {
    if (picked.length === 0 || mutation.isPending) return;
    mutation.mutate(
      { itemIds: picked.map((item) => item.id), target },
      {
        onSuccess: (result) => {
          if (!workspaceId) return;
          carryOverDone({
            workspaceId,
            sourceListId,
            place,
            role,
            unselectedCount: unselectedCarryOverCount(items, selected),
            result,
          });
        },
      },
    );
  };

  const offline = !online || mutation.error instanceof CarryOverOfflineError;
  const failed = mutation.isError && !offline;

  const row = (item: ShoppingItem, index: number, on: boolean) => (
    <Pressable
      key={item.id}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={item.amount ? `${item.name}, ${item.amount}` : item.name}
      onPress={() => setSelected((prev) => toggleCarryOverItem(prev, item.id))}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 46,
        borderTopWidth: index === 0 ? 0 : 1,
        borderTopColor: ROW_LINE[scheme],
      }}
    >
      {on ? <PickedGlyph /> : <UnpickedGlyph />}
      <Text style={{ fontSize: 19, width: 24, textAlign: "center" }}>
        {getShoppingCategoryIcon(item.category)}
      </Text>
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: 15.5,
          fontWeight: "500",
          color: item.status === "pending" && !on ? theme.textBody : theme.text,
        }}
      >
        {item.name}
      </Text>
      {item.amount ? (
        <Text style={{ fontSize: 13, color: theme.textMuted }}>{item.amount}</Text>
      ) : null}
    </Pressable>
  );

  const openLists = openCarryOverTargets(lists, sourceListId);

  return (
    <View
      style={
        bare
          ? undefined
          : {
              backgroundColor: theme.surface,
              borderRadius: radius.xl,
              borderWidth: 1.5,
              borderColor: OFFER_BORDER[scheme],
              paddingVertical: 14,
              paddingHorizontal: spacing[4],
              ...shadows.soft,
            }
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
        <MissingGlyph />
        <Text style={{ flex: 1, fontSize: 17, lineHeight: 24, fontWeight: "600", color: theme.text }}>
          {t("shoppingMode.unavailableSection")}
        </Text>
        <View
          style={{
            backgroundColor: MISSING_BADGE_BG[scheme],
            borderRadius: radius.full,
            paddingHorizontal: 10,
            paddingVertical: 3,
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: "600", color: MISSING_BADGE_TEXT[scheme] }}>
            {t("notifications.productCount", { count: missing.length })}
          </Text>
        </View>
      </View>
      <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.textBody, marginTop: 4 }}>
        {t("carryOver.hint")}
      </Text>

      <View style={{ marginTop: 6 }}>
        {missing.map((item, index) => row(item, index, selected.has(item.id)))}
        {unticked.length > 0 ? (
          <>
            <Text
              style={{
                fontSize: 11.5,
                lineHeight: 16,
                fontWeight: "600",
                letterSpacing: 0.4,
                color: theme.textMuted,
                marginTop: 6,
                textTransform: "uppercase",
              }}
            >
              {t("carryOver.untickedSection")}
            </Text>
            {unticked.map((item, index) => row(item, index, selected.has(item.id)))}
          </>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityHint={t("carryOver.sheetTitle")}
        onPress={() => setSheetOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 44,
          marginTop: 4,
          borderTopWidth: 1,
          borderTopColor: ROW_LINE[scheme],
        }}
      >
        <Image
          source={brandAssets.listBag}
          style={{ width: 26, height: 26, resizeMode: "contain" }}
          accessibilityIgnoresInvertColors
        />
        <Text numberOfLines={2} style={{ flex: 1, fontSize: 14, color: theme.textBody }}>
          {target.kind === "new" ? t("carryOver.toNewList") : t("carryOver.toList")}{" "}
          <Text style={{ fontWeight: "600", color: theme.text }}>
            {t("carryOver.quoted", { name: target.name })}
          </Text>
        </Text>
        <Text style={{ fontSize: 14, fontWeight: "600", color: LINK_GREEN[scheme] }}>
          {t("carryOver.change")}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: picked.length === 0 || offline || mutation.isPending }}
        disabled={picked.length === 0 || offline || mutation.isPending}
        onPress={onAdd}
        style={{
          minHeight: 48,
          marginTop: 6,
          borderRadius: radius.full,
          backgroundColor: theme.accent,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: spacing[2],
          opacity: picked.length === 0 || offline ? 0.55 : 1,
        }}
      >
        {mutation.isPending ? (
          <ActivityIndicator color={DARK_GREEN[scheme]} />
        ) : (
          <>
            {picked.length > 0 ? <PlusGlyph color={DARK_GREEN[scheme]} /> : null}
            <Text style={{ fontSize: 15, fontWeight: "600", color: DARK_GREEN[scheme] }}>
              {picked.length > 0
                ? t("carryOver.add", { count: picked.length })
                : t("carryOver.pickSome")}
            </Text>
          </>
        )}
      </Pressable>

      {offline || failed ? (
        <Text
          style={{
            fontSize: 12.5,
            lineHeight: 18,
            color: failed ? theme.danger : theme.textBody,
            textAlign: "center",
            marginTop: spacing[2],
          }}
        >
          {offline ? t("carryOver.offline") : t("carryOver.failed")}
        </Text>
      ) : null}

      <CarryOverTargetSheet
        visible={sheetOpen}
        pickedNames={picked.map((item) => item.name)}
        newListName={defaultName}
        openLists={openLists}
        value={target}
        onPick={(next) => {
          setChoice(next);
          setSheetOpen(false);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

/** A2 / S3: where the missing products went, with "Otwórz listę" while that list is open. */
export function CarryOverDoneCard({
  title,
  listName,
  detail,
  note,
  onOpen,
}: {
  title: string;
  listName: string;
  detail: string;
  note?: string | null;
  onOpen: (() => void) | null;
}) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  return (
    <View
      style={{
        backgroundColor: DONE_BG[scheme],
        borderRadius: radius.xl,
        borderWidth: 1.5,
        borderColor: OFFER_BORDER[scheme],
        paddingVertical: 14,
        paddingHorizontal: spacing[4],
        gap: spacing[3],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
        <Image
          source={brandAssets.listCreated}
          style={{ width: 60, height: 60, resizeMode: "contain" }}
          accessibilityIgnoresInvertColors
        />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <PickedGlyph size={18} />
            <Text
              numberOfLines={2}
              style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: "600", color: theme.text }}
            >
              {title}
            </Text>
          </View>
          <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 22, fontWeight: "700", color: theme.text }}>
            {listName}
          </Text>
          <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, color: theme.textBody }}>
            {detail}
          </Text>
          {note ? (
            <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.textMuted }}>{note}</Text>
          ) : null}
        </View>
      </View>
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={{
            minHeight: 44,
            borderRadius: radius.full,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: OFFER_BORDER[scheme],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: "600", color: DARK_GREEN[scheme] }}>
            {t("carryOver.openList")}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
