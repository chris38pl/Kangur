import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";
import type {
  ProposalOperation,
  TextProposalGroup,
} from "@/features/ai/schemas";
import {
  NO_CHOICES,
  countKept,
  groupRows,
  looseRows,
  reviewedOperations,
  type ReviewChoices,
} from "@/features/ai/text-proposal-selection";
import { BackIcon } from "@/features/auth/auth-icons";
import { getCategoryBadgeColors } from "@/features/shopping-item/category-badge-colors";

const CHECKED = "#2F8F84";

type Proposal = {
  shoppingContext?: { title: string };
  operations: ProposalOperation[];
  groups?: TextProposalGroup[];
};

type Props = {
  visible: boolean;
  proposal: Proposal | null;
  busy: boolean;
  /** Every row with the op to send (unticked rows as "ignore"). */
  onConfirm: (operations: ProposalOperation[]) => void;
  onCancel: () => void;
};

function toggled(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function CheckRow({
  operation,
  included,
  onToggle,
  last,
}: {
  operation: ProposalOperation;
  included: boolean;
  onToggle?: () => void;
  last: boolean;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const badge = getCategoryBadgeColors(operation.category, scheme);
  const subtitle = [operation.amount, operation.note].filter(Boolean).join(" · ");

  return (
    <Pressable
      onPress={onToggle}
      disabled={!onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: included }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
        paddingVertical: spacing[3],
        minHeight: 52,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: theme.border,
        opacity: included ? 1 : 0.55,
      }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 8,
          backgroundColor: included ? CHECKED : theme.bg,
          borderWidth: included ? 0 : 1.5,
          borderColor: theme.border,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {included ? (
          <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>✓</Text>
        ) : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            ...typography.body,
            fontWeight: "500",
            lineHeight: 22,
            color: included ? theme.text : theme.textMuted,
          }}
        >
          {operation.name}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={2}
            style={{ ...typography.caption, color: theme.textMuted, marginTop: 2 }}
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
          numberOfLines={1}
          style={{ ...typography.caption, fontSize: 12, fontWeight: "600", color: badge.text }}
        >
          {t(`categories.${operation.category}`)}
        </Text>
      </View>
    </Pressable>
  );
}

function GroupIcon({ kind, color }: { kind: "dish" | "wish"; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {kind === "dish" ? (
        <>
          <Path d="M3 11h18" />
          <Path d="M5 11v4a5 5 0 0 0 5 5h4a5 5 0 0 0 5-5v-4" />
          <Path d="M9 7c0-1 1-1.5 1-2.5M14 7c0-1 1-1.5 1-2.5" />
        </>
      ) : (
        <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      )}
    </Svg>
  );
}

function OutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        marginTop: spacing[3],
        minHeight: 44,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: theme.primary,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing[4],
      }}
    >
      <Text style={{ ...typography.label, color: CHECKED }}>{label}</Text>
    </Pressable>
  );
}

function TextButton({
  label,
  onPress,
  color = CHECKED,
}: {
  label: string;
  onPress: () => void;
  /** Green for "Przywróć"; rejecting is not a go-ahead, so it is not green (2 XII). */
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ ...typography.label, color }}>{label}</Text>
    </Pressable>
  );
}

/**
 * Review of a text import that found dishes or wishes. Typed products are
 * listed first; each dish or wish is a group that can be unticked row by row,
 * swapped for its one row ("Zamień na danie") or thrown away.
 */
export function TextProposalReview({ visible, proposal, busy, onConfirm, onCancel }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const [choices, setChoices] = useState<ReviewChoices>(NO_CHOICES);
  const [shownFor, setShownFor] = useState<Proposal | null>(null);

  // A new proposal starts with nothing unticked.
  if (proposal !== shownFor) {
    setShownFor(proposal);
    setChoices(NO_CHOICES);
  }

  const groups = useMemo(() => proposal?.groups ?? [], [proposal]);
  const operations = useMemo(() => proposal?.operations ?? [], [proposal]);
  const loose = useMemo(() => looseRows(operations, groups), [operations, groups]);
  const reviewed = useMemo(
    () => (proposal ? reviewedOperations(proposal, choices) : []),
    [proposal, choices],
  );
  const count = countKept(reviewed);

  const toggleRow = (id: string) =>
    setChoices((c) => ({ ...c, off: toggled(c.off, id) }));
  const toggleSwap = (id: string) =>
    setChoices((c) => ({ ...c, swapped: toggled(c.swapped, id) }));
  const toggleReject = (id: string) =>
    setChoices((c) => ({ ...c, rejected: toggled(c.rejected, id) }));

  const sectionLabel = (label: string) => (
    <Text
      style={{
        ...typography.caption,
        fontSize: 12,
        fontWeight: "600",
        letterSpacing: 0.6,
        color: theme.textMuted,
        marginTop: spacing[5],
        marginBottom: spacing[2],
      }}
    >
      {label.toUpperCase()}
    </Text>
  );

  // Many dishes and ideas run past the footer: a pill says there is more
  // below until the person gets there (owner, 2 XII).
  const scrollRef = useRef<ScrollView>(null);
  const metricsRef = useRef({ viewport: 0, content: 0, offset: 0, footer: 0 });
  const [moreBelow, setMoreBelow] = useState(false);
  const bottomPad = insets.bottom + 160;
  const updateMoreBelow = () => {
    const m = metricsRef.current;
    const visibleBottom = m.offset + m.viewport - m.footer;
    const hidden = m.content - bottomPad - visibleBottom;
    const next = m.viewport > 0 && hidden > 24;
    setMoreBelow((current) => (current === next ? current : next));
  };

  const card = {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: radius.xl,
    paddingHorizontal: spacing[4],
    backgroundColor: theme.surface,
  } as const;

  return (
    <Modal
      visible={visible && proposal !== null}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onCancel}
    >
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <View
          style={{
            paddingTop: insets.top + spacing[2],
            paddingHorizontal: spacing[4],
            paddingBottom: spacing[2],
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel={t("workspace.cancel")}
            hitSlop={8}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <BackIcon size={20} />
          </Pressable>
          <Text
            style={{ flex: 1, textAlign: "center", ...typography.caption, color: theme.textMuted }}
          >
            {t("ai.textReviewTitle")}
          </Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          ref={scrollRef}
          scrollEventThrottle={64}
          onLayout={(event) => {
            metricsRef.current.viewport = event.nativeEvent.layout.height;
            updateMoreBelow();
          }}
          onContentSizeChange={(_width, height) => {
            metricsRef.current.content = height;
            updateMoreBelow();
          }}
          onScroll={(event) => {
            metricsRef.current.offset = event.nativeEvent.contentOffset.y;
            updateMoreBelow();
          }}
          contentContainerStyle={{
            paddingHorizontal: spacing[5],
            paddingBottom: bottomPad,
          }}
        >
          {proposal?.shoppingContext?.title ? (
            <Text style={{ ...typography.title, color: theme.text }}>
              {proposal.shoppingContext.title}
            </Text>
          ) : null}
          <Text style={{ ...typography.caption, color: theme.textBody, marginTop: spacing[1] }}>
            {t("ai.textReviewSubtitle")}
          </Text>

          {loose.length > 0 ? (
            <>
              {sectionLabel(t("ai.textReviewProducts"))}
              <View style={card}>
                {loose.map((op, index) => (
                  <CheckRow
                    key={op.proposalRowId}
                    operation={op}
                    included={!choices.off.has(op.proposalRowId)}
                    onToggle={() => toggleRow(op.proposalRowId)}
                    last={index === loose.length - 1}
                  />
                ))}
              </View>
            </>
          ) : null}

          {groups.length > 0 ? sectionLabel(t("ai.textReviewGroups")) : null}
          {groups.map((group) => {
            const rows = groupRows(operations, group.groupId);
            const rejected = choices.rejected.has(group.groupId);
            const swapped = choices.swapped.has(group.groupId);
            const isDish = group.kind === "dish";

            if (rejected) {
              return (
                <View
                  key={group.groupId}
                  style={{
                    ...card,
                    borderStyle: "dashed",
                    marginBottom: spacing[3],
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ flex: 1, ...typography.body, color: theme.textMuted }}>
                    {t("ai.textReviewRejected", { name: group.title })}
                  </Text>
                  <TextButton label={t("ai.textReviewRestore")} onPress={() => toggleReject(group.groupId)} />
                </View>
              );
            }

            return (
              <View
                key={group.groupId}
                style={{ ...card, paddingTop: spacing[4], paddingBottom: spacing[1], marginBottom: spacing[3] }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: radius.md,
                      backgroundColor: theme.accent,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <GroupIcon kind={group.kind} color={CHECKED} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={2} style={{ ...typography.headline, color: theme.text }}>
                      {group.title}
                    </Text>
                    <Text style={{ ...typography.caption, color: theme.textMuted }}>
                      {swapped
                        ? t("ai.textReviewOneItem")
                        : isDish
                          ? t("ai.mealProposalUncheckHint")
                          : t("ai.textReviewWishCaption")}
                    </Text>
                  </View>
                </View>

                <View style={{ marginTop: spacing[2] }}>
                  {swapped ? (
                    <CheckRow operation={group.alternative} included last />
                  ) : (
                    rows.map((op, index) => (
                      <CheckRow
                        key={op.proposalRowId}
                        operation={op}
                        included={!choices.off.has(op.proposalRowId)}
                        onToggle={() => toggleRow(op.proposalRowId)}
                        last={index === rows.length - 1}
                      />
                    ))
                  )}
                </View>

                <OutlineButton
                  label={
                    swapped
                      ? isDish
                        ? t("ai.textReviewSwapBackDish")
                        : t("ai.textReviewSwapBackWish")
                      : isDish
                        ? t("ai.textReviewSwapToDish")
                        : t("ai.textReviewSwapToItem", { name: group.title })
                  }
                  onPress={() => toggleSwap(group.groupId)}
                />
                <TextButton
                  label={isDish ? t("ai.mealProposalReject") : t("ai.textReviewRejectWish")}
                  onPress={() => toggleReject(group.groupId)}
                  color={theme.danger}
                />
              </View>
            );
          })}
        </ScrollView>

        {moreBelow ? (
          <Pressable
            onPress={() => {
              const m = metricsRef.current;
              scrollRef.current?.scrollTo({
                y: m.offset + Math.max(120, (m.viewport - m.footer) * 0.8),
                animated: true,
              });
            }}
            accessibilityRole="button"
            style={{
              position: "absolute",
              alignSelf: "center",
              bottom: metricsRef.current.footer + spacing[3],
              flexDirection: "row",
              alignItems: "center",
              gap: spacing[2],
              minHeight: 40,
              paddingHorizontal: spacing[4],
              borderRadius: radius.full,
              backgroundColor: theme.text,
              shadowColor: "#08121C",
              shadowOpacity: 0.2,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 6,
              zIndex: 5,
            }}
          >
            <Text style={{ color: theme.bg, fontSize: 16, lineHeight: 18 }}>↓</Text>
            <Text style={{ ...typography.caption, fontWeight: "600", color: theme.bg }}>
              {t("ai.textReviewMoreBelow")}
            </Text>
          </Pressable>
        ) : null}

        <View
          onLayout={(event) => {
            metricsRef.current.footer = event.nativeEvent.layout.height;
            updateMoreBelow();
          }}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: spacing[5],
            paddingTop: spacing[3],
            paddingBottom: insets.bottom + spacing[4],
            backgroundColor: theme.bg,
            borderTopWidth: 1,
            borderTopColor: theme.border,
          }}
        >
          <Pressable
            disabled={busy}
            onPress={() => (count > 0 ? onConfirm(reviewed) : onCancel())}
            accessibilityRole="button"
            style={{
              backgroundColor: theme.primary,
              borderRadius: radius.lg,
              minHeight: 54,
              alignItems: "center",
              justifyContent: "center",
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={{ ...typography.label, color: theme.onPrimary }}>
                {count > 0
                  ? t("ai.suggestAddProducts", { count })
                  : t("ai.textReviewAddNothing")}
              </Text>
            )}
          </Pressable>
          <TextButton label={t("workspace.cancel")} onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}
