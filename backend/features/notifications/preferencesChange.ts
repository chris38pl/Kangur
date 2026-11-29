import type { EventPropsMap } from "@shared/analytics/events";

/** The switches of the notification settings, with the name analytics uses. */
const SWITCHES = {
  silentMode: "silent_mode",
  workspaceInvitations: "workspace_invitations",
  shoppingStarted: "shopping_started",
  shoppingFinished: "shopping_finished",
  shoppingListCreated: "shopping_list_created",
  shoppingListDeleted: "shopping_list_deleted",
  appUpdates: "app_updates",
  newFeatures: "new_features",
  offersPromos: "offers_promos",
} as const;

export type NotificationSwitchKey = keyof typeof SWITCHES;

export type NotificationSwitches = Partial<
  Record<NotificationSwitchKey, boolean | null | undefined>
>;

/**
 * Props of `notification_preferences_changed`: which switches went off and on
 * between two saved rows. Null when nothing changed (a save of the same values).
 * Pure, so `pnpm test:unit` covers it. Names of switches only, no text.
 */
export function preferencesChange(
  before: NotificationSwitches,
  after: NotificationSwitches,
): EventPropsMap["notification_preferences_changed"] | null {
  const turnedOff: string[] = [];
  const turnedOn: string[] = [];
  for (const [key, name] of Object.entries(SWITCHES) as Array<
    [keyof typeof SWITCHES, string]
  >) {
    const was = Boolean(before[key]);
    const now = Boolean(after[key]);
    if (was === now) continue;
    (now ? turnedOn : turnedOff).push(name);
  }
  if (turnedOff.length === 0 && turnedOn.length === 0) return null;
  return {
    turned_off: turnedOff,
    turned_on: turnedOn,
    silent_mode: Boolean(after.silentMode),
  };
}
