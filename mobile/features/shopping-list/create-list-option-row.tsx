import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AiBadgeOnIcon } from "@/components/ai-badge";
import { useColorScheme } from "@/components/useColorScheme";
import { brand, colors, radius, shadows, spacing, typography } from "@/design-system/tokens";

type Props = {
  icon: string;
  title: string;
  subtitle: string;
  disabled?: boolean;
  soon?: boolean;
  soonLabel?: string;
  /** Soft danger styling for destructive actions (same row layout). */
  tone?: "default" | "danger";
  /** Compact trailing badge (e.g. Premium) — takes precedence over chevron when set. */
  badge?: string;
  /** Uses a free AI use: small "AI" pill on the icon. */
  ai?: boolean;
  /** For a plain symbol icon (e.g. "✕"); emoji keep their own colors. */
  iconColor?: string;
  onPress: () => void;
};

/** Circle behind a destructive option's icon: soft red, a dark red tint in dark. */
const DANGER_CIRCLE = { light: "#FDECEC", dark: "#3B2A31" } as const;

export function CreateListOptionRow({
  icon,
  title,
  subtitle,
  disabled,
  soon,
  soonLabel,
  tone = "default",
  badge,
  ai = false,
  iconColor,
  onPress,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const isDanger = tone === "danger";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={ai ? `${title}, ${t("common.aiBadge")}. ${subtitle}` : undefined}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
        paddingVertical: spacing[4],
        paddingHorizontal: spacing[4],
        borderRadius: radius.xl,
        backgroundColor: theme.surface,
        borderWidth: soon ? 1.5 : 1,
        borderColor: soon
          ? brand.primaryLight
          : isDanger
            ? `${theme.danger}40`
            : theme.border,
        borderStyle: soon ? "dashed" : "solid",
        minHeight: 72,
        marginBottom: spacing[3],
        opacity: disabled && !soon ? 0.6 : 1,
        ...(!soon ? shadows.soft : null),
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.full,
          backgroundColor: isDanger ? DANGER_CIRCLE[scheme] : theme.backdrop,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 20, ...(iconColor ? { color: iconColor, fontWeight: "700" as const } : null) }}>
          {icon}
        </Text>
        {ai ? <AiBadgeOnIcon ringColor={theme.surface} /> : null}
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            ...typography.headline,
            color: isDanger ? theme.danger : theme.text,
          }}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={{
            ...typography.caption,
            color: theme.textMuted,
            marginTop: 2,
          }}
          numberOfLines={2}
        >
          {subtitle}
        </Text>
      </View>

      {soon ? (
        <View
          style={{
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[1],
            borderRadius: radius.full,
            backgroundColor: theme.accent,
          }}
        >
          <Text
            style={{
              fontSize: 10,
              lineHeight: 14,
              fontWeight: "700",
              letterSpacing: 0.6,
              color: scheme === "dark" ? theme.primary : brand.primaryHover,
              textTransform: "uppercase",
            }}
          >
            {soonLabel}
          </Text>
        </View>
      ) : badge ? (
        <View
          style={{
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[1],
            borderRadius: radius.full,
            backgroundColor: scheme === "dark" ? "#3A2F24" : "#FFF9F2",
            borderWidth: 1,
            borderColor: scheme === "dark" ? "#5C4630" : "#F0E0D0",
          }}
        >
          <Text
            style={{
              fontSize: 10,
              lineHeight: 14,
              fontWeight: "700",
              letterSpacing: 0.4,
              color: scheme === "dark" ? "#E8B07A" : "#C47A3A",
              textTransform: "uppercase",
            }}
          >
            {badge}
          </Text>
        </View>
      ) : (
        <Text
          style={{
            fontSize: 26,
            lineHeight: 28,
            color: theme.textMuted,
            fontWeight: "300",
          }}
        >
          ›
        </Text>
      )}
    </Pressable>
  );
}
