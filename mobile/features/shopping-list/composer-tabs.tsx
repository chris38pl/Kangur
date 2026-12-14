import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AiBadge } from "@/components/ai-badge";
import { useColorScheme } from "@/components/useColorScheme";
import { colors, spacing } from "@/design-system/tokens";
import {
  composerTabKeys,
  type ComposerTab,
} from "@/features/shopping-list/composer-tab-order";

export type { ComposerTab };

type Props = {
  value: ComposerTab;
  onChange: (tab: ComposerTab) => void;
  showDish: boolean;
  showHistory: boolean;
  disabled?: boolean;
  /**
   * Ingredients for the dishes are being prepared: the other tabs wait, so the
   * dish form never unmounts mid-run.
   */
  locked?: boolean;
};

const TRACK = { light: "#F1F5F5", dark: "#1A2229" } as const;

const LABEL_KEY: Record<ComposerTab, string> = {
  manual: "list.composerTabManual",
  text: "list.composerTabText",
  dish: "list.composerDish",
  history: "home.quickHistory",
};

/**
 * Larger system text grows the labels up to this much. Four tabs share one row
 * on a 360 px phone: up to here "Tekst, zdjęcie" breaks between its two words
 * in all ten languages, past it a word would break (checked on Expo web, 14 XII).
 */
const MAX_FONT_SCALE = 1.2;

/**
 * How products get onto a list (owner's choice, variant A, 2 XII 2026):
 * one row of tabs instead of folding sections, so the products keep the
 * screen. The AI tabs carry the same pill as on Start. Previous lists have
 * their own tab since 3 XII and the dish form since 14 XII (owner's ideas).
 *
 * A tab is as wide as its label plus an equal share of the rest, so the four
 * fit on a 360 px phone. Only "Tekst, zdjęcie" may wrap to a second line
 * (larger text); one-word labels never break.
 */
export function ComposerTabs({
  value,
  onChange,
  showDish,
  showHistory,
  disabled = false,
  locked = false,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const track = TRACK[scheme];

  const tabs = composerTabKeys({ showDish, showHistory }).map((key) => ({
    key,
    label: t(LABEL_KEY[key]),
    ai: key !== "manual",
  }));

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
        const tabDisabled = disabled || (locked && !selected);
        return (
          <Pressable
            key={tab.key}
            disabled={tabDisabled}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: tabDisabled }}
            accessibilityLabel={tab.ai ? `${tab.label}, ${t("common.aiBadge")}` : tab.label}
            style={{
              flexGrow: 1,
              flexShrink: tab.key === "text" ? 1 : 0,
              flexBasis: "auto",
              minHeight: 40,
              paddingHorizontal: spacing[1],
              paddingVertical: 6,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? theme.surface : "transparent",
              opacity: locked && !selected && !disabled ? 0.45 : 1,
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
              numberOfLines={2}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={{
                fontSize: 13.5,
                lineHeight: 18,
                fontWeight: "600",
                textAlign: "center",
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
