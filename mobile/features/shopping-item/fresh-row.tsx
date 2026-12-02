import { type ReactNode, type Ref, useEffect, useRef } from "react";
import type { View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius } from "@/design-system/tokens";
import { useReducedMotion } from "@/lib/motion";

export type FreshHighlight = {
  /** New value = play again (a later import of the same product). */
  token: number;
  /** Place among the new rows, top to bottom: each one starts a bit later. */
  order: number;
  /** AI rows also give a small bump; a row typed by hand only glows. */
  kind: "ai" | "manual";
};

/** Delay between rows, so six products land one after another in ~0.4 s. */
const STAGGER_MS = 70;
const GLOW_HOLD_MS = 900;
const GLOW_FADE_MS = 1600;
/**
 * The glow reaches a bit past the row into the screen margin (24 pt), so it
 * does not sit tight on the icon and the "..." (owner, 2 XII).
 */
const GLOW_BLEED = 12;

/**
 * A list row that has just arrived (owner, 2 XII 2026): a mint background that
 * fades out over about 2.5 s, and for AI rows a small bump, one row after
 * another. With reduced motion only the background stays, without the bump.
 */
export function FreshRow({
  highlight,
  rowRef,
  children,
}: {
  highlight: FreshHighlight | null;
  rowRef?: Ref<View>;
  children: ReactNode;
}) {
  const scheme = useColorScheme() ?? "light";
  const accent = colors[scheme].accent;
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0);
  const scale = useSharedValue(1);

  const token = highlight?.token ?? null;
  const order = highlight?.order ?? 0;
  const kind = highlight?.kind ?? null;

  // Once per token: a row that only moves (more rows of the same import came
  // in above it) must not glow a second time.
  const playedTokenRef = useRef<number | null>(null);

  useEffect(() => {
    if (token === null || playedTokenRef.current === token) return;
    playedTokenRef.current = token;
    const delay = Math.min(order, 12) * STAGGER_MS;
    glow.value = withDelay(
      delay,
      withSequence(
        withTiming(1, { duration: 160 }),
        withDelay(GLOW_HOLD_MS, withTiming(0, { duration: GLOW_FADE_MS })),
      ),
    );
    if (kind === "ai" && !reduceMotion) {
      scale.value = withDelay(
        delay,
        withSequence(
          withTiming(1.025, { duration: 140 }),
          withSpring(1, { damping: 12, stiffness: 220 }),
        ),
      );
    }
  }, [token, order, kind, reduceMotion, glow, scale]);

  const glowStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(glow.value, [0, 1], [`${accent}00`, accent]),
  }));
  const bumpStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View ref={rowRef} collapsable={false} style={bumpStyle}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: -GLOW_BLEED,
            right: -GLOW_BLEED,
            top: 2,
            bottom: 2,
            borderRadius: radius.md,
          },
          glowStyle,
        ]}
      />
      {children}
    </Animated.View>
  );
}
