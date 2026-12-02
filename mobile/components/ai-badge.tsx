import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";

/** Dark teal: white "AI" on it reads at 5:1, also on the mint icon circle. */
const AI_BADGE_BACKGROUND = "#1E7F6E";

/**
 * Small "AI" pill on options that use a free AI use (Start quick actions,
 * the new-list sheet, the list screen). The word follows the language
 * (`common.aiBadge`: KI, IA…). `ringColor` matches what is behind it, so the
 * pill looks cut out of the icon circle.
 */
export function AiBadge({
  ringColor,
  style,
}: {
  ringColor: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          height: 18,
          minWidth: 26,
          paddingHorizontal: 5,
          borderRadius: 9,
          borderWidth: 2,
          borderColor: ringColor,
          backgroundColor: AI_BADGE_BACKGROUND,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Text
        style={{
          color: "#FFFFFF",
          fontSize: 9.5,
          lineHeight: 12,
          fontWeight: "800",
          letterSpacing: 0.4,
        }}
      >
        {t("common.aiBadge")}
      </Text>
    </View>
  );
}

/** The same pill placed on the top-right edge of a round icon. */
export function AiBadgeOnIcon({ ringColor }: { ringColor: string }) {
  return (
    <AiBadge ringColor={ringColor} style={{ position: "absolute", top: -5, right: -10 }} />
  );
}
