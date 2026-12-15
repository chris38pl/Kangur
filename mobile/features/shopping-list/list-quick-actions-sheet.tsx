import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { sheetScrim } from "@/design-system/theme";
import { colors, radius, shadows, spacing, typography } from "@/design-system/tokens";

import { CreateListOptionRow } from "./create-list-option-row";

/**
 * Held list on Start ("Ostatnie listy"): finish it without shopping or
 * delete it, without opening it first (owner, 2 XII 2026).
 */
export function ListQuickActionsSheet({
  listName,
  visible,
  onFinish,
  onDelete,
  onClose,
}: {
  listName: string;
  visible: boolean;
  onFinish: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("workspace.cancel")}
          onPress={onClose}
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
            paddingHorizontal: spacing[6],
            paddingTop: spacing[5],
            paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2],
            ...shadows.soft,
          }}
        >
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={{ ...typography.headline, color: theme.text, marginBottom: spacing[4] }}
          >
            {listName}
          </Text>
          <CreateListOptionRow
            icon="✕"
            iconColor={scheme === "dark" ? theme.primary : "#1E7F6E"}
            title={t("list.finishList")}
            subtitle={t("list.finishListHint")}
            onPress={onFinish}
          />
          <CreateListOptionRow
            icon="🗑"
            title={t("list.delete")}
            subtitle={t("history.deleteHint")}
            tone="danger"
            onPress={onDelete}
          />
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ ...typography.label, color: theme.textBody }}>{t("workspace.cancel")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
