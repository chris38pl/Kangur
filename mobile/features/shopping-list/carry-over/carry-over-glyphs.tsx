import Svg, { Circle, Path } from "react-native-svg";

import { useColorScheme } from "@/components/useColorScheme";
import { brand, colors } from "@/design-system/tokens";

/** Picked: a filled circle with a tick (A1 rows). */
export function PickedGlyph({ size = 24, color = brand.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Circle cx={12} cy={12} r={11} fill={color} />
      <Path
        d="M7 12.5l3.2 3.2L17 9"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Not picked: an empty ring. */
export function UnpickedGlyph({ size = 24 }: { size?: number }) {
  const dark = (useColorScheme() ?? "light") === "dark";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Circle
        cx={12}
        cy={12}
        r={10.2}
        fill={dark ? colors.dark.surface : "#FFFFFF"}
        stroke={dark ? "#5B6B7A" : "#B5C2C9"}
        strokeWidth={1.6}
      />
    </Svg>
  );
}

/** Radio for the target sheet (A3). */
export function RadioGlyph({ on, size = 24 }: { on: boolean; size?: number }) {
  if (!on) return <UnpickedGlyph size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Circle cx={12} cy={12} r={11} fill={brand.primary} />
      <Circle cx={12} cy={12} r={4.5} fill="#FFFFFF" />
    </Svg>
  );
}

export function PlusGlyph({ size = 18, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path d="M12 5v14M5 12h14" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

/** Red dot with a cross, as the "Czego nie było" heading of the summary. */
export function MissingGlyph({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Circle cx={12} cy={12} r={12} fill="#E05A5A" />
      <Path d="M8.5 8.5l7 7M15.5 8.5l-7 7" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
