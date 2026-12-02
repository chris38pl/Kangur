import { Image, Modal, Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, Mask, Rect } from "react-native-svg";

import { useColorScheme } from "@/components/useColorScheme";
import { brandAssets } from "@/design-system/brand-assets";
import { colors, radius, spacing, typography } from "@/design-system/tokens";

import type { TourRect } from "./tour-targets";

export type SpotlightHole = TourRect & { radius: number };

const DIM = "rgba(16, 26, 38, 0.68)";
const RING = "#8FE3D1";
const BUTTON = "#1E7F6E";
const SIDE = 20;
const MAX_BUBBLE_WIDTH = 420;
const ARROW = 16;
const GAP = 12;

/** A measured view plus breathing room, as a hole in the dimmed layer. */
export function holeAround(
  rect: TourRect,
  options: { padding?: number; round?: boolean; radius?: number } = {},
): SpotlightHole {
  const padding = options.padding ?? 6;
  const width = rect.width + padding * 2;
  const height = rect.height + padding * 2;
  return {
    x: rect.x - padding,
    y: rect.y - padding,
    width,
    height,
    radius: options.round ? Math.min(width, height) / 2 : (options.radius ?? 18),
  };
}

type Props = {
  visible: boolean;
  /** The first hole is the one the bubble points at. */
  holes: SpotlightHole[];
  title: string;
  body: string;
  stepLabel?: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Android back button. */
  onRequestClose: () => void;
};

/**
 * Dims the screen except the given holes and shows one short bubble with the
 * Kangur. Used by the Start guide and the "Zacznij zakupy" tip.
 */
export function SpotlightOverlay({
  visible,
  holes,
  title,
  body,
  stepLabel,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  onRequestClose,
}: Props) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const { width, height } = useWindowDimensions();

  const anchor = holes[0];
  if (!visible || !anchor) return null;

  const bubbleWidth = Math.min(width - SIDE * 2, MAX_BUBBLE_WIDTH);
  const bubbleLeft = (width - bubbleWidth) / 2;
  const anchorCenterX = anchor.x + anchor.width / 2;
  const above = anchor.y + anchor.height / 2 > height / 2;
  const arrowLeft = Math.min(
    Math.max(anchorCenterX - bubbleLeft - ARROW / 2, 18),
    bubbleWidth - ARROW - 18,
  );

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      <View style={{ flex: 1 }} accessibilityViewIsModal>
        <Svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <Mask id="kangur-spotlight" x={0} y={0} width={width} height={height}>
              <Rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />
              {holes.map((hole, index) => (
                <Rect
                  key={index}
                  x={hole.x}
                  y={hole.y}
                  width={hole.width}
                  height={hole.height}
                  rx={hole.radius}
                  ry={hole.radius}
                  fill="#000000"
                />
              ))}
            </Mask>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill={DIM} mask="url(#kangur-spotlight)" />
        </Svg>

        {holes.map((hole, index) => (
          <View
            key={index}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: hole.x,
              top: hole.y,
              width: hole.width,
              height: hole.height,
              borderRadius: hole.radius,
              borderWidth: 2,
              borderColor: RING,
            }}
          />
        ))}

        <View
          style={{
            position: "absolute",
            left: bubbleLeft,
            width: bubbleWidth,
            ...(above
              ? { bottom: height - anchor.y + GAP }
              : { top: anchor.y + anchor.height + GAP }),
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
              ...(above ? { bottom: -ARROW / 2 + 1 } : { top: -ARROW / 2 + 1 }),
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
            <Text
              accessibilityRole="header"
              style={{ ...typography.headline, color: theme.text, flex: 1 }}
            >
              {title}
            </Text>
            {stepLabel ? (
              <Text style={{ ...typography.caption, color: theme.textMuted, fontWeight: "600" }}>
                {stepLabel}
              </Text>
            ) : null}
          </View>
          <Text style={{ ...typography.body, color: theme.textBody, marginTop: spacing[3] }}>
            {body}
          </Text>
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
      </View>
    </Modal>
  );
}
