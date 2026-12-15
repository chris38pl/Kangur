import { useColorScheme } from "@/components/useColorScheme";
import { brandAssetsFor, type BrandAssets } from "@/design-system/brand-assets";

/** Brand drawings for the current theme: in dark, the copies with a dark circle and no white edge. */
export function useBrandAssets(): BrandAssets {
  return brandAssetsFor(useColorScheme());
}
