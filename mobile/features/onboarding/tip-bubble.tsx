import { Image, Pressable, Text, View } from "react-native";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { colors, radius, spacing, typography } from "@/design-system/tokens";

const BUTTON = "#1E7F6E";
const ARROW = 16;

export const TIP_DIM = "rgba(16, 26, 38, 0.68)";

type Props = {
  title: string;
  body: string;
  stepLabel?: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Where the little arrow points: down (bubble above the target) or up. */
  arrow: "down" | "up";
  /** Arrow position from the bubble's left edge. */
  arrowLeft: number;
};

/** The guide's bubble: the Kangur, a title, one sentence and the buttons. */
export function TipBubble({
  title,
  body,
  stepLabel,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  arrow,
  arrowLeft,
}: Props) {
  const brandAssets = useBrandAssets();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: radius.xl,
        paddingTop: spacing[4],
        paddingHorizontal: spacing[4],
        paddingBottom: spacing[3],
        shadowColor: "#08121C",
        shadowOpacity: 0.3,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: arrowLeft,
          ...(arrow === "down" ? { bottom: -ARROW / 2 + 1 } : { top: -ARROW / 2 + 1 }),
          width: ARROW,
          height: ARROW,
          backgroundColor: theme.surface,
          borderRadius: 3,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
        <Image
          source={brandAssets.icon}
          style={{ width: 36, height: 36, borderRadius: 18 }}
          accessibilityIgnoresInvertColors
        />
        <Text accessibilityRole="header" style={{ ...typography.headline, color: theme.text, flex: 1 }}>
          {title}
        </Text>
        {stepLabel ? (
          <Text style={{ ...typography.caption, color: theme.textMuted, fontWeight: "600" }}>
            {stepLabel}
          </Text>
        ) : null}
      </View>
      <Text style={{ ...typography.body, color: theme.textBody, marginTop: spacing[3] }}>{body}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: secondaryLabel ? "space-between" : "flex-end",
          marginTop: spacing[3],
        }}
      >
        {secondaryLabel && onSecondary ? (
          <Pressable
            onPress={onSecondary}
            accessibilityRole="button"
            hitSlop={8}
            style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing[2] }}
          >
            <Text style={{ ...typography.label, color: theme.textBody }}>{secondaryLabel}</Text>
          </Pressable>
        ) : null}
        {/* Static style: a style function lost its background on Android (Expo Go, 2 XII). */}
        <Pressable
          onPress={onPrimary}
          accessibilityRole="button"
          android_ripple={{ color: "rgba(255, 255, 255, 0.25)" }}
          style={{
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: spacing[5],
            borderRadius: 22,
            overflow: "hidden",
            backgroundColor: BUTTON,
          }}
        >
          <Text style={{ ...typography.label, color: "#FFFFFF" }}>{primaryLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}
