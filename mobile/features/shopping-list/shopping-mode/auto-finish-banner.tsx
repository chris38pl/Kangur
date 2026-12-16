import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColorScheme } from "@/components/useColorScheme";
import { brand, colors, radius, shadows, spacing } from "@/design-system/tokens";

import { AutoFinish, useAutoFinishCountdown } from "./auto-finish";
import { countdownShare, secondsLeft } from "./finish-trip-logic";

/** Dark green for text on white, as on the "Nie było" card (the app is light-only). */
/** Each colour with its dark-theme twin. */
const ACTION_TEXT = { light: "#1E7F6E", dark: brand.primaryLight } as const;
const BORDER = { light: "#BFE9DF", dark: "#2F5E55" } as const;

/**
 * The last product was ticked, so the trip ends by itself after a short countdown
 * (app 1.0.11). "Cofnij" stops it: the ticks stay and the shopper stays in the store.
 */
export function AutoFinishBanner({ listId }: { listId: string }) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const { endsAt, now } = useAutoFinishCountdown(listId);

  if (endsAt === null) return null;

  const seconds = Math.max(1, secondsLeft(endsAt, now));
  const share = countdownShare(endsAt, now);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: spacing[3],
        right: spacing[3],
        bottom: spacing[3] + insets.bottom,
        zIndex: 30,
      }}
    >
      <View
        style={{
          backgroundColor: theme.surface,
          borderRadius: radius.xl,
          borderWidth: 1.5,
          borderColor: BORDER[scheme],
          overflow: "hidden",
          ...shadows.fab,
        }}
      >
        <View style={{ height: 4, backgroundColor: theme.accent }}>
          <View
            style={{
              height: 4,
              width: `${share * 100}%`,
              backgroundColor: theme.primary,
            }}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing[3],
            paddingVertical: spacing[3],
            paddingLeft: spacing[4],
            paddingRight: spacing[3],
          }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: radius.full,
              backgroundColor: theme.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: theme.onPrimary,
                fontSize: 17,
                fontWeight: "700",
                lineHeight: 20,
              }}
            >
              ✓
            </Text>
          </View>
          <View
            style={{ flex: 1, minWidth: 0 }}
            accessibilityLiveRegion="polite"
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 15.5,
                lineHeight: 21,
                fontWeight: "700",
                color: theme.text,
              }}
            >
              {t("shoppingMode.autoFinishTitle")}
            </Text>
            <Text
              numberOfLines={2}
              style={{
                fontSize: 13,
                lineHeight: 18,
                color: theme.textBody,
                marginTop: 1,
              }}
            >
              {t("shoppingMode.autoFinishCountdown", { seconds })}
            </Text>
          </View>
          <Pressable
            onPress={() => AutoFinish.cancel(listId)}
            accessibilityRole="button"
            hitSlop={8}
            style={{
              minHeight: 40,
              paddingHorizontal: spacing[4],
              borderRadius: radius.full,
              borderWidth: 1.5,
              borderColor: theme.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{ fontSize: 14.5, fontWeight: "600", color: ACTION_TEXT[scheme] }}
            >
              {t("shoppingMode.autoFinishUndo")}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
