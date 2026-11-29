/**
 * When Kangur asks for notifications, and what the quiet line in the
 * notification settings and panel says. Pure (no React Native), so
 * `pnpm test:push-permission` covers it.
 *
 * Kangur's notifications are about what household members do, so the Home
 * card asks only in a shared space. The system dialog shows only after
 * "Turn on". A first "Not now" hides the card for 30 days, a second one for
 * good. A "no" in the system dialog counts the same.
 */

/** What the system says about Kangur's notifications on this phone. */
export type PushPermission = {
  status: "granted" | "denied" | "undetermined";
  /**
   * False when the system dialog will not show again: only the system
   * settings can turn notifications on. Android 13+ reports a never-asked app
   * as "denied" with canAskAgain true, so the status alone cannot tell
   * "never asked" from "said no".
   */
  canAskAgain: boolean;
};

/** The answers to Kangur's own card on this phone. */
export type PushAskState = {
  declines: number;
  lastDeclinedAtMs: number | null;
};

export const NO_PUSH_ANSWERS: PushAskState = {
  declines: 0,
  lastDeclinedAtMs: null,
};

export const PUSH_ASK_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
export const PUSH_ASK_MAX_DECLINES = 2;

/**
 * Where the card answers live on this phone. Kept on sign-out on purpose
 * (clearLocalUserData): a "no" here stays a "no".
 */
export const PUSH_ANSWERS_STORAGE_KEY = "kangur.push.answers.v1";

/** The notification types Kangur pushes to a phone. */
export type PushRelevantPreferences = {
  silentMode: boolean;
  workspaceInvitations: boolean;
  shoppingStarted: boolean;
  shoppingFinished: boolean;
  shoppingListCreated: boolean;
  shoppingListDeleted: boolean;
};

function isPhone(platformOS: string): boolean {
  return platformOS === "ios" || platformOS === "android";
}

/** Kangur would send this person pushes: not muted and at least one type on. */
export function kangurSendsPushes(
  prefs: PushRelevantPreferences | null | undefined,
): boolean {
  if (!prefs || prefs.silentMode) return false;
  return (
    prefs.workspaceInvitations ||
    prefs.shoppingStarted ||
    prefs.shoppingFinished ||
    prefs.shoppingListCreated ||
    prefs.shoppingListDeleted
  );
}

/** The system dialog would show if Kangur asked now. */
export function canShowSystemDialog(permission: PushPermission): boolean {
  return permission.status !== "granted" && permission.canAskAgain;
}

export function shouldShowPushPrompt(input: {
  platformOS: string;
  /** Null until the system has been read. */
  permission: PushPermission | null;
  /** The active space has at least two people. */
  sharedWorkspace: boolean;
  kangurNotificationsOn: boolean;
  /** Null until the stored answers have been read. */
  answers: PushAskState | null;
  nowMs: number;
}): boolean {
  if (!isPhone(input.platformOS)) return false;
  if (!input.permission || !canShowSystemDialog(input.permission)) return false;
  if (!input.sharedWorkspace || !input.kangurNotificationsOn) return false;
  if (!input.answers) return false;

  const { declines, lastDeclinedAtMs } = input.answers;
  if (declines >= PUSH_ASK_MAX_DECLINES) return false;
  if (declines === 0) return true;
  if (lastDeclinedAtMs === null) return false;
  return input.nowMs - lastDeclinedAtMs >= PUSH_ASK_COOLDOWN_MS;
}

/** "Not now" on the card, or a "no" in the system dialog it opened. */
export function recordPushDecline(
  answers: PushAskState,
  nowMs: number,
): PushAskState {
  return { declines: answers.declines + 1, lastDeclinedAtMs: nowMs };
}

export type PushPermissionLine = "none" | "turn-on" | "blocked";

/**
 * The quiet line in the notification settings and panel. "turn-on": the
 * system dialog can still show (an iPhone that was never asked has no
 * notification switch in Settings). "blocked": only the system settings help.
 */
export function pushPermissionLine(input: {
  platformOS: string;
  permission: PushPermission | null;
  kangurNotificationsOn: boolean;
}): PushPermissionLine {
  if (!isPhone(input.platformOS)) return "none";
  if (!input.permission || !input.kangurNotificationsOn) return "none";
  if (input.permission.status === "granted") return "none";
  return input.permission.canAskAgain ? "turn-on" : "blocked";
}

/** Reads what `serializePushAnswers` wrote; anything else counts as no answers. */
export function parsePushAnswers(raw: string | null): PushAskState {
  if (!raw) return NO_PUSH_ANSWERS;
  try {
    const value = JSON.parse(raw) as Partial<PushAskState> | null;
    const declines =
      typeof value?.declines === "number" && Number.isFinite(value.declines)
        ? Math.max(0, Math.floor(value.declines))
        : 0;
    const lastDeclinedAtMs =
      typeof value?.lastDeclinedAtMs === "number" &&
      Number.isFinite(value.lastDeclinedAtMs)
        ? value.lastDeclinedAtMs
        : null;
    return { declines, lastDeclinedAtMs };
  } catch {
    return NO_PUSH_ANSWERS;
  }
}

export function serializePushAnswers(answers: PushAskState): string {
  return JSON.stringify(answers);
}
