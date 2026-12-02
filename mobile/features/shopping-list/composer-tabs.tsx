import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AiBadge } from "@/components/ai-badge";
import { useColorScheme } from "@/components/useColorScheme";
import { colors, spacing } from "@/design-system/tokens";

export type ComposerTab = "manual" | "text" | "recipe";

type Props = {
  value: ComposerTab;
  onChange: (tab: ComposerTab) => void;
  showRecipe: boolean;
  disabled?: boolean;
};

const TRACK = { light: "#F1F5F5", dark: "#1A2229" } as const;

/**
 * How products get onto a list (owner's choice, variant A, 2 XII 2026):
 * one row of tabs instead of three folding sections, so the products keep
 * the screen. The AI tabs carry the same pill as on Start.
 */
export function ComposerTabs({ value, onChange, showRecipe, disabled = false }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const track = TRACK[scheme];

  const tabs: { key: ComposerTab; label: string; ai: boolean }[] = [
    { key: "manual", label: t("list.composerTabManual"), ai: false },
    { key: "text", label: t("list.composerTabText"), ai: true },
    ...(showRecipe
      ? [{ key: "recipe" as const, label: t("list.composerTabRecipe"), ai: true }]
      : []),
  ];

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        gap: 4,
        padding: 4,
        marginTop: spacing[2],
        borderRadius: 14,
        backgroundColor: track,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {tabs.map((tab) => {
        const selected = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            disabled={disabled}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={tab.ai ? `${tab.label}, ${t("common.aiBadge")}` : tab.label}
            style={{
              flex: 1,
              minHeight: 40,
              paddingHorizontal: spacing[1],
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? theme.surface : "transparent",
              ...(selected
                ? {
                    shadowColor: "#1F2B45",
                    shadowOpacity: 0.12,
                    shadowRadius: 4,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: 2,
                  }
                : null),
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 13.5,
                lineHeight: 18,
                fontWeight: "600",
                color: selected ? theme.text : theme.textMuted,
              }}
            >
              {tab.label}
            </Text>
            {tab.ai ? (
              <AiBadge ringColor={track} style={{ position: "absolute", top: -9, right: 2 }} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
