import { getShoppingCategoryIcon } from "@shared/shopping-categories";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from "@/design-system/tokens";
import { sheetScrim } from "@/design-system/theme";
import type { ShoppingItem } from "@/features/shopping-item/schemas";

type Props = {
  visible: boolean;
  /** Products still open, in the order shopping mode shows them. */
  items: ShoppingItem[];
  onConfirm: () => void;
  onBack: () => void;
  busy?: boolean;
};

/**
 * "Zakończ zakupy" with products still open (app 1.0.11): every open product is
 * listed, with its amount and note, before it becomes "Nie było". Same frame as
 * FeedbackSheet.
 */
export function FinishOpenItemsSheet({
  visible,
  items,
  onConfirm,
  onBack,
  busy = false,
}: Props) {
  const { t } = useTranslation();
  const brandAssets = useBrandAssets();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const backLabel = t("shoppingMode.finishOpenBack");

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onBack}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: sheetScrim(scheme),
          }}
        />

        <View
          style={{
            backgroundColor: theme.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            paddingHorizontal: spacing[6],
            paddingTop: spacing[5],
            paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2],
            ...shadows.soft,
          }}
        >
          <View style={{ alignItems: "center" }}>
            <Image
              source={brandAssets.shoppingFinished}
              style={{ width: 104, height: 96, resizeMode: "contain" }}
              accessibilityLabel=""
            />
            <Text
              style={{
                ...typography.title,
                fontSize: 24,
                lineHeight: 30,
                color: theme.text,
                textAlign: "center",
                marginTop: spacing[3],
              }}
            >
              {t("shoppingMode.finishOpenTitle")}
            </Text>
            <Text
              style={{
                ...typography.body,
                fontSize: 15,
                lineHeight: 22,
                color: theme.textBody,
                textAlign: "center",
                marginTop: spacing[2],
              }}
            >
              {t("shoppingMode.finishOpenBody", { count: items.length })}
            </Text>
          </View>

          <ScrollView
            style={{
              maxHeight: 214,
              marginTop: spacing[4],
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.section,
            }}
            contentContainerStyle={{ paddingHorizontal: spacing[4] }}
          >
            {items.map((item, index) => (
              <View
                key={item.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 48,
                  paddingVertical: spacing[1],
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: theme.border,
                }}
              >
                <Text style={{ fontSize: 19, width: 24, textAlign: "center" }}>
                  {getShoppingCategoryIcon(item.category)}
                </Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 15.5, fontWeight: "500", color: theme.text }}
                  >
                    {item.name}
                  </Text>
                  {item.note ? (
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 12.5, color: theme.textMuted }}
                    >
                      {item.note}
                    </Text>
                  ) : null}
                </View>
                {item.amount ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 13,
                      color: theme.textMuted,
                      flexShrink: 0,
                      maxWidth: "40%",
                    }}
                  >
                    {item.amount}
                  </Text>
                ) : null}
              </View>
            ))}
          </ScrollView>

          <Text
            style={{
              ...typography.caption,
              color: theme.textMuted,
              textAlign: "center",
              marginTop: spacing[3],
            }}
          >
            {t("shoppingMode.finishOpenHint")}
          </Text>

          <Pressable
            disabled={busy}
            onPress={onConfirm}
            accessibilityRole="button"
            style={{
              marginTop: spacing[4],
              minHeight: 56,
              borderRadius: radius.full,
              backgroundColor: theme.primary,
              alignItems: "center",
              justifyContent: "center",
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={{ ...typography.label, color: theme.onPrimary }}>
                {t("shoppingMode.finishShopping")}
              </Text>
            )}
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={onBack}
            accessibilityRole="button"
            style={{
              marginTop: spacing[2],
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ ...typography.label, color: theme.textMuted }}>
              {backLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
