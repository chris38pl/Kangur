import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";

import { NameBadgesArt } from "./name-badges-art";
import { NameField } from "./name-field";

type Props = {
  badges: { left: string; right: string; you: "left" | "right" };
  /** A quiet confirmation above the art, e.g. "Jesteś w przestrzeni Dom". */
  chip?: string | null;
  title: string;
  body: string;
  value: string;
  onChangeText: (value: string) => void;
  /** Where the filled-in name came from ("Wpisane z konta Google. Możesz zmienić."). */
  hint: string | null;
  error: string | null;
  /** What the other person will see, e.g. "Kasia zaprasza Cię do przestrzeni Dom". */
  preview?: { label: string; text: string } | null;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
  busy?: boolean;
  /**
   * The keyboard is up: a smaller picture and no body text, so the field and the badge
   * that follows it stay in view on small phones.
   */
  compact?: boolean;
};

/**
 * The one place that asks for a name: before inviting, and right after joining. Two
 * kangaroos with name badges show what the household will see, the field comes filled in
 * from the account when it has a name, and the step can always be skipped.
 */
export function NameStep({
  badges,
  chip,
  title,
  body,
  value,
  onChangeText,
  hint,
  error,
  preview,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  busy = false,
  compact = false,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  // Both places (the invite sheet, the join screen) have spacing[6] at the sides. The
  // picture also follows the screen height, so "Next" stays in view without scrolling.
  const screen = useWindowDimensions();
  const fullArt = Math.min(320, screen.width - spacing[6] * 2, Math.round(screen.height * 0.27));
  const artWidth = compact ? Math.min(200, fullArt) : fullArt;

  return (
    <View style={{ alignItems: "center", gap: spacing[3] }}>
      {chip ? (
        <View
          style={{
            backgroundColor: theme.accent,
            borderRadius: radius.full,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[1] + 2,
          }}
        >
          <Text style={{ ...typography.caption, color: theme.primary, fontWeight: "700" }}>
            {chip}
          </Text>
        </View>
      ) : null}

      <NameBadgesArt
        left={badges.left}
        right={badges.right}
        you={badges.you}
        width={artWidth}
      />

      <View style={{ alignSelf: "stretch", gap: spacing[2] }}>
        <Text
          accessibilityRole="header"
          style={{ ...typography.title, color: theme.text, textAlign: "center" }}
        >
          {title}
        </Text>
        {compact ? null : (
          <Text
            style={{
              ...typography.body,
              color: theme.textBody,
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            {body}
          </Text>
        )}
      </View>

      <View style={{ alignSelf: "stretch" }}>
        <NameField
          label={t("name.yourName")}
          value={value}
          onChangeText={onChangeText}
          hint={hint}
          onSubmitEditing={onPrimary}
          showPreview={false}
        />
        {error ? (
          <Text style={{ ...typography.caption, color: theme.danger }}>{error}</Text>
        ) : null}
      </View>

      {preview ? (
        <View
          style={{
            alignSelf: "stretch",
            backgroundColor: theme.section,
            borderRadius: radius.md,
            paddingHorizontal: spacing[4],
            paddingVertical: spacing[3],
            gap: 2,
          }}
        >
          <Text style={{ ...typography.caption, color: theme.textMuted }}>{preview.label}</Text>
          <Text style={{ ...typography.label, color: theme.text }}>{preview.text}</Text>
        </View>
      ) : null}

      <View style={{ alignSelf: "stretch", marginTop: spacing[2] }}>
        <Pressable
          onPress={onPrimary}
          disabled={busy}
          accessibilityRole="button"
          style={{
            backgroundColor: theme.primary,
            borderRadius: radius.full,
            paddingVertical: spacing[4],
            alignItems: "center",
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <Text style={{ ...typography.label, color: theme.onPrimary }}>{primaryLabel}</Text>
          )}
        </Pressable>
        <Pressable
          onPress={onSecondary}
          disabled={busy}
          accessibilityRole="button"
          style={{ minHeight: 44, marginTop: spacing[2], alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ ...typography.label, color: theme.textMuted }}>{secondaryLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}
