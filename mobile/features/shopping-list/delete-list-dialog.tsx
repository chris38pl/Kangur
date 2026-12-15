import { ActivityIndicator, Image, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { sheetScrim } from "@/design-system/theme";
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from "@/design-system/tokens";

type Props = {
  visible: boolean;
  listName: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * Branded confirm sheet when deleting / archiving a shopping list.
 */
export function DeleteListDialog({
  visible,
  listName,
  busy = false,
  onCancel,
  onConfirm,
}: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("list.deleteBack")}
          onPress={onCancel}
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
            paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[4],
            ...shadows.soft,
          }}
        >
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel={t("list.deleteBack")}
            hitSlop={12}
            style={{
              alignSelf: "flex-end",
              width: 36,
              height: 36,
              borderRadius: radius.full,
              backgroundColor: theme.section,
              alignItems: "center",
              justifyContent: "center",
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

          <View style={{ alignItems: "center", marginTop: spacing[1] }}>
            <Image
              source={brandAssets.deleteList}
              style={{ width: 260, height: 260, resizeMode: "contain" }}
              accessibilityLabel=""
            />
          </View>

          <Text
            style={{
              ...typography.title,
              color: theme.text,
              textAlign: "center",
              marginTop: spacing[5],
            }}
          >
            {t("list.deleteTitle")}
          </Text>
          <Text
            style={{
              ...typography.body,
              color: theme.textBody,
              textAlign: "center",
              marginTop: spacing[3],
              paddingHorizontal: spacing[2],
            }}
          >
            {t("list.deleteBody", { name: listName })}
          </Text>

          <Pressable
            disabled={busy}
            onPress={onConfirm}
            style={{
              marginTop: spacing[6],
              minHeight: 56,
              borderRadius: radius.full,
              backgroundColor: theme.danger,
              alignItems: "center",
              justifyContent: "center",
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={{ ...typography.label, color: theme.onPrimary }}>
                {t("list.deleteConfirm")}
              </Text>
            )}
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={onCancel}
            style={{
              marginTop: spacing[3],
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ ...typography.label, color: theme.textMuted }}>
              {t("list.deleteBack")}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
