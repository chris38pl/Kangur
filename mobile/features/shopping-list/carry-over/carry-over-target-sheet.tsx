import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { brandAssets } from "@/design-system/brand-assets";
import { sheetScrim } from "@/design-system/theme";
import { brand, colors, radius, shadows, spacing } from "@/design-system/tokens";
import type { ShoppingList } from "@/features/shopping-list/schemas";

import type { CarryOverTargetChoice } from "./carry-over-logic";
import { PlusGlyph, RadioGlyph } from "./carry-over-glyphs";

/** Each colour with its dark-theme twin. */
const PICKED_BORDER = { light: "#43BFA8", dark: brand.primaryLight } as const;
const PICKED_BG = { light: "#F2FBF8", dark: colors.dark.accent } as const;
const DARK_GREEN = { light: "#1E7F6E", dark: brand.primaryLight } as const;

type Props = {
  visible: boolean;
  /** Names of the picked products, one line under the title. */
  pickedNames: string[];
  newListName: string;
  openLists: ShoppingList[];
  value: CarryOverTargetChoice;
  onPick: (choice: CarryOverTargetChoice) => void;
  onClose: () => void;
};

/** A3 "Dokąd dodać?": a new list, or one of the open lists of the space. */
export function CarryOverTargetSheet({
  visible,
  pickedNames,
  newListName,
  openLists,
  value,
  onPick,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();

  const optionStyle = (on: boolean) => ({
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: spacing[3],
    minHeight: 66,
    paddingHorizontal: 14,
    paddingVertical: spacing[2],
    borderRadius: 18,
    borderWidth: on ? 2 : 1,
    borderColor: on ? PICKED_BORDER[scheme] : theme.border,
    backgroundColor: on ? PICKED_BG[scheme] : theme.surface,
  });

  const newOn = value.kind === "new";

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
            maxHeight: "88%",
            backgroundColor: theme.bg,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            paddingTop: spacing[3],
            paddingBottom: spacing[5] + insets.bottom,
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
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing[2],
              paddingHorizontal: spacing[5],
              marginTop: spacing[3],
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: "700", color: theme.text }}>
                {t("carryOver.sheetTitle")}
              </Text>
              <Text
                numberOfLines={2}
                style={{ fontSize: 14, lineHeight: 20, color: theme.textBody, marginTop: 4 }}
              >
                {pickedNames.join(", ")}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("carryOver.close")}
              hitSlop={12}
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.full,
                backgroundColor: theme.section,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 18, lineHeight: 20, color: theme.textMuted }}>×</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: spacing[5],
              paddingTop: spacing[3],
              gap: 10,
            }}
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: newOn }}
              onPress={() => onPick({ kind: "new", name: newListName })}
              style={optionStyle(newOn)}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: radius.full,
                  backgroundColor: theme.accent,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <PlusGlyph size={20} color={DARK_GREEN[scheme]} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 15.5, fontWeight: "600", color: theme.text }}>
                  {t("carryOver.newList")}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 12.5, color: theme.textBody, marginTop: 2 }}>
                  {t("carryOver.newListName", { name: newListName })}
                </Text>
              </View>
              <RadioGlyph on={newOn} />
            </Pressable>

            {openLists.length > 0 ? (
              <Text
                style={{
                  fontSize: 11.5,
                  lineHeight: 16,
                  fontWeight: "600",
                  letterSpacing: 0.4,
                  color: theme.textMuted,
                  marginTop: 4,
                  textTransform: "uppercase",
                }}
              >
                {t("carryOver.openLists")}
              </Text>
            ) : null}

            {openLists.map((list) => {
              const on = value.kind === "list" && value.listId === list.id;
              return (
                <Pressable
                  key={list.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => onPick({ kind: "list", listId: list.id, name: list.name })}
                  style={optionStyle(on)}
                >
                  <Image
                    source={brandAssets.listBag}
                    style={{ width: 42, height: 42, resizeMode: "contain" }}
                    accessibilityIgnoresInvertColors
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontSize: 15.5, fontWeight: "600", color: theme.text }}>
                      {list.name}
                    </Text>
                    <Text style={{ fontSize: 12.5, color: theme.textBody, marginTop: 2 }}>
                      {t("notifications.productCount", { count: list.itemCount })}
                    </Text>
                  </View>
                  <RadioGlyph on={on} />
                </Pressable>
              );
            })}

            <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.textBody, marginTop: 2 }}>
              {t("carryOver.sheetHint")}
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
