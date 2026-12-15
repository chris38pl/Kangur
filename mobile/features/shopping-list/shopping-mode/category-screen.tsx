import {
  getShoppingCategoryIcon,
  isShoppingCategory,
  type ShoppingCategory,
} from "@shared/shopping-categories";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Image,
  Pressable,
  Text,
  View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";

import {
  ShoppingCategorySkeleton,
  SkeletonBone,
} from "@/components/skeleton";
import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { shoppingDensity } from "@/design-system/shopping-density";
import { LoadingTransition, layoutTransition } from "@/lib/motion";
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from "@/design-system/tokens";
import { BackIcon } from "@/features/auth/auth-icons";
import { getCategoryBadgeColors } from "@/features/shopping-item/category-badge-colors";
import { shoppingItemsQueryKey } from "@/features/shopping-item/query-keys";
import type { ShoppingItem } from "@/features/shopping-item/schemas";
import { useShoppingItems } from "@/features/shopping-item/useShoppingItems";
import { useShoppingSession } from "@/features/shopping-list/session/useShoppingSession";
import { useShoppingList } from "@/features/shopping-list/useShoppingLists";
import { navigateBack, replaceDetails } from "@/lib/navigation";
import { RemoteChangeToast, useListRealtime } from "@/lib/realtime";

import { useAutoFinishRunning, useStopAutoFinishWhenOpen } from "./auto-finish";
import { AutoFinishBanner } from "./auto-finish-banner";
import {
  getCategoryTripPosition,
  nextCategoryWithActive,
  sortItemsInCategory,
} from "./category-progress";
import { afterOwnTick, finishShoppingTrip } from "./finish-trip";
import { FinishedElsewhereSheet, useFinishedElsewhere } from "./finished-elsewhere";
import { ShoppingFeedbackBanner } from "./shopping-feedback-banner";
import { SwipeableItemRow } from "./swipeable-item-row";

type StatusFeedback = {
  item: ShoppingItem;
  previousStatus: ShoppingItem["status"];
  appliedStatus: "bought" | "unavailable";
  index: number;
};

type Props = {
  listId: string;
  category: string;
};

function DoneItemCard({
  item,
  onRestore,
}: {
  item: ShoppingItem;
  onRestore: () => void;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const badge = getCategoryBadgeColors(item.category);

  return (
    <Pressable
      onPress={onRestore}
      accessibilityRole="button"
      style={{
        backgroundColor: theme.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: theme.border,
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        marginBottom: spacing[3],
        ...shadows.soft,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing[3],
          opacity: 0.45,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.lg,
            backgroundColor: badge.background,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 22 }}>
            {getShoppingCategoryIcon(item.category)}
          </Text>
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              ...typography.headline,
              color: theme.text,
              fontSize: 16,
              lineHeight: 22,
            }}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          {item.note ? (
            <Text
              style={{
                ...typography.caption,
                color: theme.textMuted,
                marginTop: 2,
              }}
              numberOfLines={1}
            >
              {item.note}
            </Text>
          ) : null}
        </View>

        {item.amount ? (
          <Text
            style={{
              ...typography.label,
              color: theme.textMuted,
              flexShrink: 0,
            }}
            numberOfLines={1}
          >
            {item.amount}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ShoppingCategoryScreen({
  listId,
  category: categoryParam,
}: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const itemsQuery = useShoppingItems(listId);
  const listQuery = useShoppingList(listId);
  const session = useShoppingSession(listId);
  const [feedback, setFeedback] = useState<StatusFeedback | null>(null);
  const [purchasedExpanded, setPurchasedExpanded] = useState(true);
  const [wasCategoryDone, setWasCategoryDone] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoFinishRunning = useAutoFinishRunning(listId);
  useStopAutoFinishWhenOpen(listId, itemsQuery.data);

  const finishedElsewhere = useFinishedElsewhere(listId, {
    errors: [listQuery.error, itemsQuery.error],
  });

  useListRealtime(listId, {
    workspaceId: listQuery.data?.workspaceId ?? null,
    cadence: "shopping",
    onGone: finishedElsewhere.check,
  });

  const category: ShoppingCategory | null = isShoppingCategory(categoryParam)
    ? categoryParam
    : null;

  const catItems = useMemo(() => {
    if (!category || !itemsQuery.data) return [];
    return sortItemsInCategory(
      itemsQuery.data.filter(
        (i) => i.category === category && i.status !== "removed",
      ),
    );
  }, [category, itemsQuery.data]);

  const active = catItems.filter((i) => i.status === "pending");
  const purchased = catItems.filter((i) => i.status === "bought");
  const unavailable = catItems.filter((i) => i.status === "unavailable");
  const doneItems = [...purchased, ...unavailable];
  const categoryDone = active.length === 0 && catItems.length > 0;

  // Auto-collapse once when the category completes; user can expand again.
  if (categoryDone !== wasCategoryDone) {
    setWasCategoryDone(categoryDone);
    if (categoryDone) {
      setPurchasedExpanded(false);
    }
  }

  const listCategoryOrder = listQuery.data?.categoryOrder;

  const next = useMemo(
    () =>
      category && itemsQuery.data
        ? nextCategoryWithActive(
            itemsQuery.data,
            category,
            listCategoryOrder,
          )
        : null,
    [category, itemsQuery.data, listCategoryOrder],
  );

  const tripPosition = useMemo(
    () =>
      category && itemsQuery.data
        ? getCategoryTripPosition(
            itemsQuery.data,
            category,
            listCategoryOrder,
          )
        : null,
    [category, itemsQuery.data, listCategoryOrder],
  );

  const patchCacheStatus = useCallback(
    (itemId: string, status: ShoppingItem["status"]) => {
      queryClient.setQueryData<ShoppingItem[]>(
        shoppingItemsQueryKey(listId, "active"),
        (prev) =>
          prev?.map((i) => (i.id === itemId ? { ...i, status } : i)) ?? prev,
      );
    },
    [listId, queryClient],
  );

  const showFeedback = (snapshot: StatusFeedback) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(snapshot);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 4000);
  };

  const applyStatus = async (
    item: ShoppingItem,
    index: number,
    status: "bought" | "unavailable",
  ) => {
    showFeedback({
      item,
      previousStatus: item.status,
      appliedStatus: status,
      index,
    });
    patchCacheStatus(item.id, status);
    afterOwnTick(listId, queryClient);
    await session.setItemStatus(item.id, status);
  };

  const restoreItem = async (snapshot: StatusFeedback) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(null);
    patchCacheStatus(snapshot.item.id, snapshot.previousStatus);
    afterOwnTick(listId, queryClient);
    await session.setItemStatus(snapshot.item.id, snapshot.previousStatus);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  if (!category) {
    return (
      <View
        style={{
          flex: 1,
          padding: spacing[6],
          backgroundColor: theme.section,
        }}
      >
        <Text style={{ color: theme.danger }}>
          {t("shoppingMode.invalidCategory")}
        </Text>
      </View>
    );
  }

  const isPending = itemsQuery.isPending;
  const badge = getCategoryBadgeColors(category);
  const nextBadge = next ? getCategoryBadgeColors(next.category) : null;
  const bannerCategory = next?.category ?? category;
  const bannerBadge = nextBadge ?? badge;

  return (
    <View style={{ flex: 1, backgroundColor: theme.section }}>
      <RemoteChangeToast />
      <View style={{ paddingTop: insets.top, backgroundColor: theme.bg }}>
        <View
          style={{
            paddingHorizontal: spacing[4],
            paddingBottom: spacing[3],
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              minHeight: 48,
            }}
          >
            <Pressable
              onPress={() => {
                if (router.canGoBack()) navigateBack();
                else replaceDetails(`/list/${listId}/shop`);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("auth.back")}
              style={{
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
                zIndex: 1,
              }}
            >
              <BackIcon size={20} />
            </Pressable>

            <View
              style={{
                position: "absolute",
                left: 48,
                right: 48,
                alignItems: "center",
              }}
            >
              <Text
                numberOfLines={1}
                style={{ ...typography.headline, color: theme.text }}
              >
                {t(`categories.${category}`)}
              </Text>
              {isPending ? (
                <SkeletonBone
                  width={72}
                  height={12}
                  borderRadius={6}
                  style={{ marginTop: 4 }}
                />
              ) : (
                <Text
                  style={{
                    ...typography.caption,
                    color: theme.textMuted,
                    marginTop: 2,
                  }}
                >
                  {t("shoppingMode.remainingShort", { count: active.length })}
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{
            padding: spacing[6],
            paddingBottom: 100 + insets.bottom,
          }}
        >
        <LoadingTransition
          variant="inline"
          loading={isPending}
          skeleton={<ShoppingCategorySkeleton />}
        >
        {categoryDone ? (
          <View
            style={{
              alignItems: "center",
              marginBottom: spacing[6],
              paddingTop: spacing[2],
            }}
          >
            <Image
              source={brandAssets.categoryComplete}
              style={{
                width: 220,
                height: 220,
                resizeMode: "contain",
              }}
              accessibilityLabel=""
            />
            <Text
              style={{
                ...typography.title,
                color: theme.text,
                marginTop: spacing[4],
                textAlign: "center",
              }}
            >
              {t("shoppingMode.categoryGreat")}
            </Text>
            <Text
              style={{
                ...typography.body,
                color: theme.textMuted,
                marginTop: spacing[1],
                textAlign: "center",
              }}
            >
              {t("shoppingMode.categoryFinishedBody")}
            </Text>
          </View>
        ) : null}

        {active.length > 0 ? (
          <View style={{ marginBottom: spacing[4] }}>
            <Text style={{ ...typography.headline, color: theme.text }}>
              {t("itemStatus.pending")}
            </Text>
            <Text
              style={{
                ...typography.caption,
                color: theme.textMuted,
                marginTop: spacing[1],
                marginBottom: spacing[3],
              }}
            >
              {t("shoppingMode.itemSwipeHint")}
            </Text>
            {active.map((item, index) => (
              <SwipeableItemRow
                key={item.id}
                item={item}
                index={index}
                onPurchase={(it, idx) => void applyStatus(it, idx, "bought")}
                onUnavailable={(it, idx) =>
                  void applyStatus(it, idx, "unavailable")
                }
              />
            ))}
          </View>
        ) : null}

        {doneItems.length > 0 ? (
          <View style={{ marginBottom: spacing[4] }}>
            <Pressable
              onPress={() => setPurchasedExpanded((v) => !v)}
              accessibilityRole="button"
              style={{
                marginBottom: purchasedExpanded ? spacing[3] : 0,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ ...typography.headline, color: theme.text }}>
                  {[
                    purchased.length > 0
                      ? `${t("shoppingMode.purchased")}${categoryDone ? ` (${purchased.length})` : ""}`
                      : null,
                    unavailable.length > 0
                      ? `${t("shoppingMode.unavailable")}${categoryDone ? ` (${unavailable.length})` : ""}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <Text style={{ ...typography.label, color: theme.textMuted }}>
                  {purchasedExpanded ? "▾" : "▸"}
                </Text>
              </View>
              <Text
                style={{
                  ...typography.caption,
                  color: theme.textMuted,
                  marginTop: spacing[1],
                }}
              >
                {t("shoppingMode.purchasedRestoreHint")}
              </Text>
            </Pressable>
            {purchasedExpanded ? (
              <Animated.View layout={layoutTransition}>
                {doneItems.map((item) => (
                  <DoneItemCard
                    key={item.id}
                    item={item}
                    onRestore={() =>
                      void restoreItem({
                        item,
                        previousStatus: "pending",
                        appliedStatus:
                          item.status === "unavailable"
                            ? "unavailable"
                            : "bought",
                        index: 0,
                      })
                    }
                  />
                ))}
              </Animated.View>
            ) : null}
          </View>
        ) : null}

        {tripPosition ? (
          <View
            style={{
              backgroundColor: theme.surface,
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: theme.border,
              padding: spacing[4],
              flexDirection: "row",
              alignItems: "center",
              gap: spacing[3],
              marginTop: spacing[2],
              ...shadows.soft,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ ...typography.headline, color: theme.text }}>
                {/* Align with hint/CTA: last = no remaining active aisles. */}
                {!next || tripPosition.current >= tripPosition.total
                  ? t("shoppingMode.categoryProgressTitleLast")
                  : t("shoppingMode.categoryProgressTitle", {
                      current: tripPosition.current,
                      total: tripPosition.total,
                    })}
              </Text>
              <Text
                style={{
                  ...typography.caption,
                  color: theme.textMuted,
                  marginTop: spacing[1],
                }}
              >
                {next
                  ? t("shoppingMode.categoryProgressHint")
                  : t("shoppingMode.categoryProgressHintLast")}
              </Text>
            </View>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.lg,
                backgroundColor: bannerBadge.background,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 34 }}>
                {getShoppingCategoryIcon(bannerCategory)}
              </Text>
            </View>
          </View>
        ) : null}

        {categoryDone ? (
          <View
            style={{
              marginTop: spacing[6],
              gap: spacing[3],
            }}
          >
            <Pressable
              onPress={() => {
                if (next) {
                  replaceDetails(`/list/${listId}/shop/${next.category}`);
                } else {
                  void finishShoppingTrip({ listId, queryClient });
                }
              }}
              style={{
                backgroundColor: theme.primary,
                borderRadius: radius.full,
                paddingVertical: spacing[4],
                alignItems: "center",
                minHeight: shoppingDensity.primaryCtaMinHeight,
                justifyContent: "center",
              }}
            >
              <Text style={{ ...typography.label, color: theme.onPrimary }}>
                {next
                  ? t("shoppingMode.continueTo", {
                      category: t(`categories.${next.category}`),
                      count: next.activeCount,
                    })
                  : t("shoppingMode.finishShopping")}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            replaceDetails(`/list/${listId}/shop`);
          }}
          accessibilityRole="button"
          accessibilityLabel={t("shoppingMode.backToCategories")}
          style={{
            marginTop: categoryDone ? spacing[3] : spacing[6],
            paddingVertical: spacing[3],
            alignItems: "center",
          }}
        >
          <Text
            style={{
              ...typography.label,
              fontWeight: "500",
              color: theme.textMuted,
            }}
          >
            {t("shoppingMode.backToCategories")}
          </Text>
        </Pressable>
        </LoadingTransition>
      </ScrollView>
      </View>

      <ShoppingFeedbackBanner
        listId={listId}
        layout="overlay"
        feedback={
          // The countdown card takes the same place once the last product is ticked.
          feedback && !autoFinishRunning
            ? { name: feedback.item.name, kind: feedback.appliedStatus }
            : null
        }
      />

      <AutoFinishBanner listId={listId} />

      <FinishedElsewhereSheet
        notice={finishedElsewhere.notice}
        onSummary={finishedElsewhere.openSummary}
        onClose={finishedElsewhere.close}
      />
    </View>
  );
}
