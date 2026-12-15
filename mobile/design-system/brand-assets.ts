/**
 * Brand image assets - prefer WebP; PNG kept as conversion source / fallback.
 */
export const brandAssets = {
  icon: require("@/assets/brand/kangur-icon.webp"),
  hero: require("@/assets/brand/kangur-hero.webp"),
  /** Cold-start brand boot mascot (single, consistent). */
  splashMascot: require("@/assets/brand/splash-mascot.webp"),
  leaveShopping: require("@/assets/brand/leave-shopping.webp"),
  error: require("@/assets/brand/error.webp"),
  /** AI temporarily unavailable / timeout (ingest, suggest, meal). */
  aiUnavailable: require("@/assets/brand/ai-unavailable.webp"),
  createListMascot: require("@/assets/brand/create-list-mascot.webp"),
  homeHero: require("@/assets/brand/home-hero.webp"),
  listBag: require("@/assets/brand/list-bag.webp"),
  listEmpty: require("@/assets/brand/list-empty.webp"),
  workspaceHero: require("@/assets/brand/workspace-hero.webp"),
  premiumUpgrade: require("@/assets/brand/premium-upgrade.webp"),
  premiumActive: require("@/assets/brand/premium-active.webp"),
  deleteList: require("@/assets/brand/delete-list.webp"),
  categoryComplete: require("@/assets/brand/category-complete.webp"),
  notificationsEmpty: require("@/assets/brand/notifications-empty.webp"),
  inviteWelcome: require("@/assets/brand/invite-welcome.webp"),
  shoppingStarted: require("@/assets/brand/shopping-started.webp"),
  shoppingFinished: require("@/assets/brand/shopping-finished.webp"),
  listCreated: require("@/assets/brand/list-created.webp"),
  silentMode: require("@/assets/brand/silent-mode.webp"),
  noCredits: require("@/assets/brand/no-credits.webp"),
  /** Soft / future force app update sheet. */
  appUpdate: require("@/assets/brand/app-update.webp"),
} as const;

/**
 * Dark-theme copies of the drawings that have a ground of their own: a light circle takes
 * colors.dark.backdrop, a white or black square is gone, the pale empty basket gets dark
 * greys. Built from the light files by scripts/build-dark-brand-assets.mjs. The rest have no
 * ground and serve both.
 */
const darkBrandAssets = {
  ...brandAssets,
  icon: require("@/assets/brand/dark/kangur-icon.webp"),
  hero: require("@/assets/brand/dark/kangur-hero.webp"),
  leaveShopping: require("@/assets/brand/dark/leave-shopping.webp"),
  error: require("@/assets/brand/dark/error.webp"),
  aiUnavailable: require("@/assets/brand/dark/ai-unavailable.webp"),
  createListMascot: require("@/assets/brand/dark/create-list-mascot.webp"),
  homeHero: require("@/assets/brand/dark/home-hero.webp"),
  listEmpty: require("@/assets/brand/dark/list-empty.webp"),
  workspaceHero: require("@/assets/brand/dark/workspace-hero.webp"),
  premiumUpgrade: require("@/assets/brand/dark/premium-upgrade.webp"),
  premiumActive: require("@/assets/brand/dark/premium-active.webp"),
  deleteList: require("@/assets/brand/dark/delete-list.webp"),
  categoryComplete: require("@/assets/brand/dark/category-complete.webp"),
  notificationsEmpty: require("@/assets/brand/dark/notifications-empty.webp"),
  inviteWelcome: require("@/assets/brand/dark/invite-welcome.webp"),
  shoppingStarted: require("@/assets/brand/dark/shopping-started.webp"),
  shoppingFinished: require("@/assets/brand/dark/shopping-finished.webp"),
  listCreated: require("@/assets/brand/dark/list-created.webp"),
  silentMode: require("@/assets/brand/dark/silent-mode.webp"),
  noCredits: require("@/assets/brand/dark/no-credits.webp"),
  appUpdate: require("@/assets/brand/dark/app-update.webp"),
} as const;

export type BrandAssets = typeof brandAssets;

/** The drawings for a colour scheme. In components use useBrandAssets(). */
export function brandAssetsFor(scheme: "light" | "dark"): BrandAssets {
  return scheme === "dark" ? darkBrandAssets : brandAssets;
}
