import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColorScheme } from "@/components/useColorScheme";
import { brand, colors, radius, spacing, typography } from "@/design-system/tokens";

/** Dark green for text on white, as on the "Nie było" card (the app is light-only). */
/** Dark-theme twin: the bright mint (the dark green reads 3:1 on dark). */
const ACTION_TEXT = { light: "#1E7F6E", dark: brand.primaryLight } as const;

/** Height of the bar without the safe area: the FAB and the sync line sit above it. */
export const FINISH_BAR_HEIGHT = 72;

type Props = {
  /** Products still open. */
  openCount: number;
  onPress: () => void;
};

/**
 * "Zakończ zakupy" while products are still open (app 1.0.11), docked at the bottom
 * of shopping mode. Outlined, because ticking stays the main action in the store.
 */
export function FinishShoppingBar({ openCount, onPress }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 10,
        minHeight: FINISH_BAR_HEIGHT + insets.bottom,
        paddingTop: spacing[3],
        paddingBottom: spacing[3] + insets.bottom,
        paddingHorizontal: spacing[4],
        backgroundColor: theme.bg,
        borderTopWidth: 1,
        borderTopColor: theme.border,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
      }}
    >
      <Text
        style={{
          flex: 1,
          ...typography.caption,
          fontSize: 14,
          color: theme.textBody,
        }}
        numberOfLines={2}
      >
        {t("shoppingMode.finishBarCaption", { count: openCount })}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={{
          minHeight: 48,
          paddingHorizontal: spacing[5],
          borderRadius: radius.full,
          borderWidth: 1.5,
          borderColor: theme.primary,
          backgroundColor: theme.surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            ...typography.label,
            color: ACTION_TEXT[scheme],
          }}
        >
          {t("shoppingMode.finishShopping")}
        </Text>
      </Pressable>
    </View>
  );
}
