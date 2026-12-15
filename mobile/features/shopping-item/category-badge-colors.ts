import type { ShoppingCategory } from "@shared/shopping-categories";

/** Soft pastel color codes per aisle (icon tile bg + accent text). */
export const CATEGORY_BADGE_COLORS: Record<
  ShoppingCategory,
  { background: string; text: string }
> = {
  fruit: { background: "#FDECEF", text: "#C45C6E" },
  vegetables: { background: "#EAF7EE", text: "#3D9B5F" },
  dairy: { background: "#E8F2FB", text: "#4A7FB5" },
  meat: { background: "#FDECEC", text: "#C45C5C" },
  fish: { background: "#E4F1FA", text: "#3D7EAD" },
  bakery: { background: "#FFF1E6", text: "#D4783A" },
  frozen: { background: "#E8F4FB", text: "#4A90B5" },
  drinks: { background: "#EAF6F4", text: "#2F8F84" },
  alcohol: { background: "#E6F7F5", text: "#2F8F84" },
  snacks: { background: "#FFF6E8", text: "#C4893A" },
  pantry: { background: "#F5F0E8", text: "#8B7355" },
  spices: { background: "#FDF4E8", text: "#B87A3A" },
  sauces: { background: "#FDEEE8", text: "#C45C3A" },
  household: { background: "#F3F4F6", text: "#6B7280" },
  cleaning: { background: "#EAF4FB", text: "#4A88B0" },
  baby: { background: "#FDF0F5", text: "#C46B8A" },
  pets: { background: "#F3F0EB", text: "#8B7355" },
  pharmacy: { background: "#EAF7F2", text: "#3D9B7A" },
  cosmetics: { background: "#F8EEF5", text: "#A85B8C" },
  electronics: { background: "#EEF1F6", text: "#5B6B85" },
  office: { background: "#F3F4F6", text: "#6B7280" },
  garden: { background: "#EAF7EE", text: "#3D9B5F" },
  diy: { background: "#F3F1EC", text: "#7A6F5D" },
  other: { background: "#F3F4F6", text: "#6B7280" },
};

/**
 * Dark theme: a dark tint of each aisle's colour with a light tint for the text, at least
 * 4.9:1. Shopping mode keeps the pastel tiles in both themes (owner, 14 XII 2026).
 */
export const CATEGORY_BADGE_COLORS_DARK: Record<
  ShoppingCategory,
  { background: string; text: string }
> = {
  fruit: { background: "#463440", text: "#DC9DA8" },
  vegetables: { background: "#25433C", text: "#8BC39F" },
  dairy: { background: "#293C51", text: "#92B2D3" },
  meat: { background: "#46343B", text: "#DC9D9D" },
  fish: { background: "#253C4F", text: "#8BB2CE" },
  bakery: { background: "#4A3A33", text: "#E5AE89" },
  frozen: { background: "#294051", text: "#92BCD3" },
  drinks: { background: "#224045", text: "#82BCB5" },
  alcohol: { background: "#224045", text: "#82BCB5" },
  snacks: { background: "#463F33", text: "#DCB889" },
  pantry: { background: "#38393A", text: "#B9AB99" },
  spices: { background: "#433B33", text: "#D4AF89" },
  sauces: { background: "#463433", text: "#DC9D89" },
  household: { background: "#303944", text: "#A6AAB3" },
  cleaning: { background: "#293E4F", text: "#92B8D0" },
  baby: { background: "#463746", text: "#DCA6B9" },
  pets: { background: "#38393A", text: "#B9AB99" },
  pharmacy: { background: "#254343", text: "#8BC3AF" },
  cosmetics: { background: "#3F3347", text: "#CB9DBA" },
  electronics: { background: "#2D3745", text: "#9DA6B6" },
  office: { background: "#303944", text: "#A6AAB3" },
  garden: { background: "#25433C", text: "#8BC39F" },
  diy: { background: "#34383C", text: "#AFA99E" },
  other: { background: "#303944", text: "#A6AAB3" },
};

/** The badge palette for a colour scheme (pastel in light, tonal in dark). */
export function categoryBadgePalette(scheme: "light" | "dark" = "light") {
  return scheme === "dark" ? CATEGORY_BADGE_COLORS_DARK : CATEGORY_BADGE_COLORS;
}

export function getCategoryBadgeColors(
  category: ShoppingCategory,
  scheme: "light" | "dark" = "light",
) {
  return categoryBadgePalette(scheme)[category];
}
