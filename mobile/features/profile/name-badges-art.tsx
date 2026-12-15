import { Image, Text, View } from "react-native";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { colors, shadows } from "@/design-system/tokens";

type Props = {
  /** Badge on the kangaroo in the green hoodie (the person who invites). */
  left: string;
  /** Badge on the kangaroo in the yellow hoodie (the person invited). */
  right: string;
  /** Which badge is the person looking at the screen: it gets the brand outline. */
  you: "left" | "right";
  width?: number;
};

/** invite-welcome.webp is 900 x 830. */
const RATIO = 830 / 900;

/**
 * Two kangaroos waving, each with a name badge: the example of how people see each other.
 * The badge of the person on the screen follows what they type.
 */
export function NameBadgesArt({ left, right, you, width = 280 }: Props) {
  const brandAssets = useBrandAssets();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const height = Math.round(width * RATIO);
  const small = width < 240;
  // Each badge hangs under its kangaroo (centres at 28% and 72% of the picture); the two
  // slots never overlap, and a long label takes a second line instead of being cut.
  const slot = Math.round(width * 0.44);

  const badge = (text: string, side: "left" | "right") => {
    const mine = side === you;
    return (
      <View
        style={{
          position: "absolute",
          bottom: Math.round(height * 0.12),
          left: Math.round(width * (side === "left" ? 0.28 : 0.72)) - Math.round(slot / 2),
          width: slot,
          alignItems: "center",
        }}
      >
        <View
          style={{
            maxWidth: slot,
            backgroundColor: theme.surface,
            borderWidth: 2,
            borderColor: mine ? theme.primary : theme.border,
            borderRadius: small ? 14 : 18,
            paddingHorizontal: small ? 9 : 12,
            paddingVertical: small ? 4 : 5,
            ...shadows.soft,
          }}
        >
          <Text
            numberOfLines={2}
            style={{
              fontSize: small ? 12 : 14,
              lineHeight: small ? 15 : 18,
              fontWeight: "800",
              color: theme.text,
              textAlign: "center",
            }}
          >
            {text}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${left}, ${right}`}
    >
      <Image
        source={brandAssets.inviteWelcome}
        style={{ width, height, resizeMode: "contain" }}
        accessibilityLabel=""
      />
      {badge(left, "left")}
      {badge(right, "right")}
    </View>
  );
}
