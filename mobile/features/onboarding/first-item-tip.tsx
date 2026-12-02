import { useEffect } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { brandAssets } from "@/design-system/brand-assets";
import { colors, radius, spacing, typography } from "@/design-system/tokens";
import { Analytics } from "@/lib/analytics";

const TIP = {
  light: { background: "#E6F6F1", border: "#BFE6DA", text: "#1F2B45", action: "#1E7F6E" },
  dark: { background: "#1E3A36", border: "#2F5A53", text: "#F2F5F8", action: "#74D4C1" },
} as const;

/**
 * Tip 4.1 under "Dodaj pozycję ręcznie" on an empty list: no dimming, because
 * the person types right away. Gone after "OK" or the first product.
 */
export function FirstItemTip({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const palette = TIP[scheme];

  useEffect(() => {
    Analytics.track("onboarding_hint_shown", { hint: "list_first_item" });
  }, []);

  return (
    <View
      accessibilityRole="summary"
      style={{
        marginTop: spacing[4],
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing[3],
        padding: spacing[3],
        paddingLeft: spacing[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.background,
      }}
    >
      <Image
        source={brandAssets.icon}
        style={{ width: 32, height: 32, borderRadius: 16 }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1 }}>
        <Text
          accessibilityLabel={`${t("onboarding.firstItemTipTap")} +.`}
          style={{ ...typography.body, color: palette.text }}
        >
          {t("onboarding.firstItemTipTap")}{" "}
          {/* A small copy of the real plus next to the field (owner, 2 XII). */}
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 7,
              backgroundColor: colors[scheme].primary,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ translateY: 4 }],
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 17, lineHeight: 19, fontWeight: "600" }}>+</Text>
          </View>
          .
        </Text>
        <Text style={{ ...typography.body, color: palette.text, marginTop: spacing[1] }}>
          {t("onboarding.firstItemTipAisle", {
            fruit: t("categories.fruit"),
            dairy: t("categories.dairy"),
          })}
        </Text>
      </View>
      <Pressable
        onPress={onDismiss}
        accessibilityRole="button"
        hitSlop={8}
        style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ ...typography.label, color: palette.action }}>{t("onboarding.ok")}</Text>
      </Pressable>
    </View>
  );
}
