import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { sheetScrim } from "@/design-system/theme";
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from "@/design-system/tokens";
import {
  deselectAll,
  selectAll,
  selectionCounts,
  toggleExcluded,
} from "@/features/ai/history-selection";
import { SuggestFromHistorySkeleton } from "@/features/ai/suggest-from-history-skeleton";
import type { SuggestFromHistoryItem } from "@/features/ai/schemas";
import { getCategoryBadgeColors } from "@/features/shopping-item/category-badge-colors";
import { LoadingTransition } from "@/lib/motion";

type Props = {
  visible: boolean;
  /** True while AI is generating the proposal (skeleton). */
  loading?: boolean;
  /** True while apply is in flight (CTA spinner). */
  busy?: boolean;
  title: string;
  items: SuggestFromHistoryItem[];
  onClose: () => void;
  onConfirm: (acceptedIds: string[]) => void;
};

const CHECKED = "#2F8F84";

function formatLastSeen(
  iso: string,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return t("ai.suggestLastSeenUnknown");
  const days = Math.max(
    0,
    Math.floor((Date.now() - then) / (24 * 60 * 60 * 1000)),
  );
  if (days === 0) return t("ai.suggestLastSeenToday");
  if (days === 1) return t("ai.suggestLastSeenYesterday");
  return t("ai.suggestLastSeenDays", { count: days });
}

function HistoryItemRow({
  item,
  included,
  lastSeenLabel,
  onToggle,
}: {
  item: SuggestFromHistoryItem;
  included: boolean;
  lastSeenLabel: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const badge = getCategoryBadgeColors(item.category, scheme);
  const detailParts = [
    item.amount?.trim(),
    item.note?.trim(),
    t("ai.suggestTimesSeen", { count: item.timesSeen }),
    lastSeenLabel,
  ].filter(Boolean);
  const subtitle = detailParts.join(" · ");

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: included }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
        paddingVertical: spacing[4],
        paddingHorizontal: spacing[4],
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
        opacity: included ? 1 : 0.55,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={2}
          style={{
            ...typography.headline,
            fontSize: 16,
            lineHeight: 22,
            color: included ? theme.text : theme.textMuted,
          }}
        >
          {item.name}
        </Text>
        {subtitle ? (
          <Text
            style={{
              ...typography.caption,
              color: theme.textMuted,
              marginTop: 2,
            }}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View
        style={{
          paddingHorizontal: spacing[3],
          paddingVertical: 4,
          borderRadius: radius.full,
          backgroundColor: badge.background,
        }}
      >
        <Text
          style={{
            ...typography.caption,
            fontSize: 12,
            fontWeight: "600",
            color: badge.text,
          }}
          numberOfLines={1}
        >
          {t(`categories.${item.category}`)}
        </Text>
      </View>

      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: included ? CHECKED : theme.bg,
          borderWidth: included ? 0 : 1.5,
          borderColor: theme.border,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {included ? (
          <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>
            ✓
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function SelectAllButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={{
        flex: 1,
        minHeight: 44,
        paddingHorizontal: spacing[2],
        paddingVertical: spacing[1],
        borderRadius: radius.full,
        borderWidth: 1.5,
        borderColor: disabled ? theme.border : theme.primary,
        backgroundColor: theme.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          ...typography.label,
          fontSize: 14,
          lineHeight: 18,
          textAlign: "center",
          color: disabled ? theme.textMuted : CHECKED,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Variant A (1.0.11, owner 14 XII): the count and two buttons above the list,
 * outside the scroll, so they stay on screen with a long proposal.
 */
function SelectAllBar({
  selected,
  total,
  canSelectAll,
  canDeselectAll,
  onSelectAll,
  onDeselectAll,
}: {
  selected: number;
  total: number;
  canSelectAll: boolean;
  canDeselectAll: boolean;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <View
      style={{
        paddingHorizontal: spacing[6],
        paddingVertical: spacing[3],
        gap: spacing[2],
        backgroundColor: theme.section,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
      }}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={{ ...typography.label, color: theme.text }}
      >
        {t("ai.suggestSelectedCount", { selected, total })}
      </Text>
      <View style={{ flexDirection: "row", gap: spacing[2] }}>
        <SelectAllButton
          label={t("ai.suggestSelectAll")}
          disabled={!canSelectAll}
          onPress={onSelectAll}
        />
        <SelectAllButton
          label={t("ai.suggestDeselectAll")}
          disabled={!canDeselectAll}
          onPress={onDeselectAll}
        />
      </View>
    </View>
  );
}

export function SuggestFromHistorySheet({
  visible,
  loading = false,
  busy,
  title,
  items,
  onClose,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();

  const itemIds = useMemo(() => items.map((i) => i.proposalRowId), [items]);
  const itemKey = itemIds.join("|");
  const [prevItemKey, setPrevItemKey] = useState(itemKey);
  // A new proposal starts with everything picked.
  const [excluded, setExcluded] = useState<Set<string>>(() => selectAll());

  if (itemKey !== prevItemKey) {
    setPrevItemKey(itemKey);
    setExcluded(selectAll());
  }

  const includedItems = useMemo(
    () => items.filter((item) => !excluded.has(item.proposalRowId)),
    [excluded, items],
  );
  const counts = selectionCounts(itemIds, excluded);

  const showSelectBar = !loading && items.length > 0;
  // Nothing picked: the button says what to do instead of "Dodaj 0 produktów".
  const nothingPicked = showSelectBar && includedItems.length === 0;
  const canConfirm = !loading && includedItems.length > 0 && !busy;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("workspace.cancel")}
          onPress={onClose}
          disabled={busy}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: sheetScrim(scheme, "rgba(31, 43, 69, 0.32)"),
          }}
        />

        <View
          style={{
            backgroundColor: theme.bg,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            maxHeight: "92%",
            ...shadows.soft,
          }}
        >
          <View
            style={{
              paddingHorizontal: spacing[6],
              paddingTop: spacing[5],
              paddingBottom: spacing[3],
              borderBottomWidth: 1,
              borderBottomColor: theme.border,
            }}
          >
            <Pressable
              onPress={onClose}
              hitSlop={12}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t("workspace.cancel")}
              style={{
                alignSelf: "flex-end",
                width: 36,
                height: 36,
                borderRadius: radius.full,
                backgroundColor: theme.section,
                alignItems: "center",
                justifyContent: "center",
                opacity: busy ? 0.5 : 1,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  lineHeight: 20,
                  color: theme.textMuted,
                  fontWeight: "600",
                }}
              >
                ×
              </Text>
            </Pressable>
            <Text style={{ ...typography.title, color: theme.text }}>
              {t("ai.suggestReviewTitle")}
            </Text>
            <Text
              style={{
                ...typography.body,
                color: theme.textBody,
                marginTop: spacing[2],
              }}
            >
              {loading ? t("ai.suggestLoadingSubtitle") : title}
            </Text>
            {!loading ? (
              <Text
                style={{
                  ...typography.caption,
                  color: theme.textMuted,
                  marginTop: spacing[2],
                }}
              >
                {t("ai.suggestPickHint")}
              </Text>
            ) : null}
          </View>

          {showSelectBar ? (
            <SelectAllBar
              selected={counts.selected}
              total={counts.total}
              canSelectAll={counts.canSelectAll && !busy}
              canDeselectAll={counts.canDeselectAll && !busy}
              onSelectAll={() => setExcluded(selectAll())}
              onDeselectAll={() => setExcluded(deselectAll(itemIds))}
            />
          ) : null}

          <ScrollView
            bounces
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: spacing[6],
              paddingTop: spacing[4],
              paddingBottom: spacing[4],
            }}
          >
            {/* Loaded, the bar above says how many there are. */}
            {loading ? (
              <Text
                style={{
                  ...typography.caption,
                  fontWeight: "700",
                  letterSpacing: 0.4,
                  color: theme.textMuted,
                  marginBottom: spacing[3],
                }}
              >
                {t("ai.suggestProductsSection").toUpperCase()}
              </Text>
            ) : null}

            <LoadingTransition
              variant="inline"
              loading={loading}
              skeleton={<SuggestFromHistorySkeleton />}
            >
              {items.length === 0 ? (
                <Text
                  style={{
                    ...typography.caption,
                    color: theme.textMuted,
                  }}
                >
                  {t("ai.suggestProposalsEmpty")}
                </Text>
              ) : (
                <View
                  style={{
                    backgroundColor: theme.surface,
                    borderRadius: radius.xl,
                    borderWidth: 1,
                    borderColor: theme.border,
                    overflow: "hidden",
                  }}
                >
                  {items.map((item) => (
                    <HistoryItemRow
                      key={item.proposalRowId}
                      item={item}
                      included={!excluded.has(item.proposalRowId)}
                      lastSeenLabel={formatLastSeen(item.lastSeenAt, t)}
                      onToggle={() =>
                        setExcluded((prev) =>
                          toggleExcluded(prev, item.proposalRowId),
                        )
                      }
                    />
                  ))}
                </View>
              )}
            </LoadingTransition>
          </ScrollView>

          <View
            style={{
              paddingHorizontal: spacing[6],
              paddingTop: spacing[3],
              paddingBottom:
                Math.max(insets.bottom, spacing[4]) + spacing[2],
              borderTopWidth: 1,
              borderTopColor: theme.border,
            }}
          >
            <Pressable
              disabled={!canConfirm}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canConfirm, busy: Boolean(busy) }}
              onPress={() =>
                onConfirm(includedItems.map((item) => item.proposalRowId))
              }
              style={{
                // While adding, the white spinner stays on green.
                backgroundColor:
                  canConfirm || busy ? theme.primary : theme.section,
                borderRadius: radius.xl,
                paddingVertical: spacing[4],
                alignItems: "center",
                borderWidth: 1,
                borderColor: nothingPicked ? theme.border : "transparent",
                opacity: canConfirm || nothingPicked ? 1 : busy ? 0.7 : 0.55,
              }}
            >
              {busy ? (
                <ActivityIndicator color={theme.onPrimary} />
              ) : (
                <Text
                  style={{
                    ...typography.headline,
                    color: canConfirm
                      ? theme.onPrimary
                      : nothingPicked
                        ? theme.textBody
                        : theme.textMuted,
                    fontWeight: "700",
                  }}
                >
                  {loading
                    ? t("ai.suggestLoadingCta")
                    : nothingPicked
                      ? t("ai.suggestPickSomeCta")
                      : t("ai.suggestAddProducts", {
                          count: includedItems.length,
                        })}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
