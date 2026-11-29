import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, spacing, typography } from "@/design-system/tokens";

/**
 * "Zapraszasz jako Kasia · Zmień": one quiet line instead of a field. Without a name it
 * reads "Zapraszasz bez imienia · Dodaj" (actionLabel).
 */
export function NameAsLine({
  text,
  onChange,
  actionLabel,
}: {
  text: string;
  onChange: () => void;
  actionLabel?: string;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const action = actionLabel ?? t("name.change");

  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
      <Text style={{ ...typography.caption, color: theme.textMuted }}>{text}</Text>
      <Text style={{ ...typography.caption, color: theme.textMuted }}>{" · "}</Text>
      <Pressable
        onPress={onChange}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${text}. ${action}`}
        style={{ paddingVertical: spacing[1] }}
      >
        <Text style={{ ...typography.caption, color: theme.primary, fontWeight: "700" }}>
          {action}
        </Text>
      </Pressable>
    </View>
  );
}
