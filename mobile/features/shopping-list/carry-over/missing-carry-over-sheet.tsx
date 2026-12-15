import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { sheetScrim } from "@/design-system/theme";
import { colors, radius, shadows, spacing, typography } from "@/design-system/tokens";
import { useShoppingItems } from "@/features/shopping-item/useShoppingItems";

import { MissingCarryOverCard } from "./missing-carry-over-card";

type Props = {
  visible: boolean;
  listId: string | null;
  listName: string;
  workspaceId: string | null;
  onClose: () => void;
  onOpenList: (listId: string) => void;
};

/** History menu, "Dodaj brakujące do listy": the same offer as on the summary, in a sheet. */
export function MissingCarryOverSheet({
  visible,
  listId,
  listName,
  workspaceId,
  onClose,
  onOpenList,
}: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const itemsQuery = useShoppingItems(listId, visible, { allowArchived: true });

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
          accessibilityLabel={t("carryOver.close")}
          onPress={onClose}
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
            maxHeight: "90%",
            backgroundColor: theme.bg,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            paddingTop: spacing[3],
            ...shadows.soft,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 5,
              borderRadius: radius.full,
              backgroundColor: scheme === "dark" ? "#3A4552" : "#DCE5E4",
            }}
          />
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("carryOver.close")}
            hitSlop={12}
            style={{
              alignSelf: "flex-end",
              marginRight: spacing[4],
              width: 36,
              height: 36,
              borderRadius: radius.full,
              backgroundColor: theme.section,
              alignItems: "center",
              justifyContent: "center",
              zIndex: 2,
            }}
          >
            <Text style={{ fontSize: 18, lineHeight: 20, color: theme.textMuted }}>×</Text>
          </Pressable>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing[1],
              paddingHorizontal: spacing[5],
              marginTop: -spacing[3],
            }}
          >
            <View style={{ flex: 1, minWidth: 0, paddingTop: spacing[3] }}>
              <Text style={{ ...typography.title, fontSize: 24, lineHeight: 30, color: theme.text }}>
                {t("carryOver.historyTitle")}
              </Text>
              <Text
                numberOfLines={1}
                style={{ ...typography.caption, fontSize: 14, color: theme.textBody, marginTop: 4 }}
              >
                {listName}
              </Text>
            </View>
            <Image
              source={brandAssets.listCreated}
              style={{ width: 96, height: 96, marginTop: spacing[3], resizeMode: "contain" }}
              accessibilityIgnoresInvertColors
            />
          </View>

          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: spacing[5],
              paddingTop: spacing[2],
              paddingBottom: spacing[5] + insets.bottom,
            }}
          >
            {itemsQuery.isPending ? (
              <View style={{ paddingVertical: spacing[8], alignItems: "center" }}>
                <ActivityIndicator color={theme.primary} />
              </View>
            ) : itemsQuery.isError ? (
              <Text style={{ ...typography.body, color: theme.textBody, textAlign: "center" }}>
                {t("history.loadFailed")}
              </Text>
            ) : listId ? (
              <MissingCarryOverCard
                key={listId}
                sourceListId={listId}
                workspaceId={workspaceId}
                items={itemsQuery.data ?? []}
                place="history"
                role="unknown"
                onOpenList={onOpenList}
                bare
              />
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
