import { type ReactNode, useEffect, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { brand } from "@/design-system/tokens";
import { useReducedMotion } from "@/lib/motion";

/** How far the ring grows outside the field, in points. */
const SPREAD = 8;
const PULSE_MS = 1200;
/** The screen settles first (skeleton → list), then the field starts to pulse. */
const START_DELAY_MS = 600;

/**
 * A soft mint ring that pulses around a field to say "tap here" (the product
 * name on a list that opened empty). With reduced motion it stays still.
 */
export function PulseRing({
  active,
  radius,
  children,
}: {
  active: boolean;
  radius: number;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Only once the field has a size: the scale is relative to it, and a ring
  // drawn at size 0 covered the whole screen for a frame (2 XII).
  const ready = active && size.width > 0 && size.height > 0;

  useEffect(() => {
    if (ready && !reduceMotion) {
      progress.value = 0;
      progress.value = withDelay(
        START_DELAY_MS,
        withRepeat(
          withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) }),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(progress);
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
  }, [ready, reduceMotion, progress]);

  const ringStyle = useAnimatedStyle(() => {
    const grow = progress.value * SPREAD * 2;
    return {
      opacity: reduceMotion ? 0.6 : 0.9 * (1 - progress.value),
      transform: [
        { scaleX: 1 + grow / Math.max(size.width, 1) },
        { scaleY: 1 + grow / Math.max(size.height, 1) },
      ],
    };
  });

  return (
    <View
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width !== size.width || height !== size.height) setSize({ width, height });
      }}
    >
      {children}
      {ready ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              borderRadius: radius,
              borderWidth: 2,
              borderColor: brand.primary,
            },
            ringStyle,
          ]}
        />
      ) : null}
    </View>
  );
}
