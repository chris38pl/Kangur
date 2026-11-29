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
   * False when the library thinks only the system settings can help.
   * Android 13+ reports a never-asked app as "denied" with canAskAgain true,
   * so the status alone cannot tell "never asked" from "said no".
   */
  canAskAgain: boolean;
};

/** Which phone this is: the rules differ between Android versions. */
export type PushDevice = {
  platformOS: string;
  /** Android API level (33 = Android 13); null elsewhere. */
  androidApiLevel: number | null;
};

/** What happened on this phone, kept across sign-outs. */
export type PushAskState = {
  /** "Not now" on the card, or a "no" in the system dialog it opened. */
  declines: number;
  lastDeclinedAtMs: number | null;
  /** How many times Kangur showed the system dialog on this phone. */
  systemAsks: number;
};

export const NO_PUSH_ANSWERS: PushAskState = {
  declines: 0,
  lastDeclinedAtMs: null,
  systemAsks: 0,
};

export const PUSH_ASK_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
export const PUSH_ASK_MAX_DECLINES = 2;

/**
 * Android 13+ shows the system dialog until the person says "Don't allow"
 * twice. A dialog closed without an answer (tap outside, Back) is no "no",
 * but the library then reports canAskAgain false, as if it were final.
 */
export const ANDROID_SYSTEM_DIALOG_LIMIT = 2;

/**
 * Where the answers live on this phone. Kept on sign-out on purpose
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
export function canShowSystemDialog(
  permission: PushPermission,
  device: PushDevice,
  answers: PushAskState,
): boolean {
  if (permission.status === "granted") return false;
  if (permission.canAskAgain) return true;
  return (
    device.platformOS === "android" &&
    device.androidApiLevel !== null &&
    device.androidApiLevel >= 33 &&
    answers.systemAsks < ANDROID_SYSTEM_DIALOG_LIMIT
  );
}

export function shouldShowPushPrompt(input: {
  device: PushDevice;
  /** Null until the system has been read. */
  permission: PushPermission | null;
  /** The active space has at least two people. */
  sharedWorkspace: boolean;
  kangurNotificationsOn: boolean;
  /** Null until the stored answers have been read. */
  answers: PushAskState | null;
  nowMs: number;
}): boolean {
  const { device, permission, answers } = input;
  if (!isPhone(device.platformOS)) return false;
  if (!permission || !answers) return false;
  if (!canShowSystemDialog(permission, device, answers)) return false;
  if (!input.sharedWorkspace || !input.kangurNotificationsOn) return false;

  if (answers.declines >= PUSH_ASK_MAX_DECLINES) return false;
  if (answers.declines === 0) return true;
  if (answers.lastDeclinedAtMs === null) return false;
  return input.nowMs - answers.lastDeclinedAtMs >= PUSH_ASK_COOLDOWN_MS;
}

/** "Not now" on the card, or a "no" in the system dialog it opened. */
export function recordPushDecline(
  answers: PushAskState,
  nowMs: number,
): PushAskState {
  return { ...answers, declines: answers.declines + 1, lastDeclinedAtMs: nowMs };
}

/** Kangur is about to show the system dialog. */
export function recordSystemAsk(answers: PushAskState): PushAskState {
  return { ...answers, systemAsks: answers.systemAsks + 1 };
}

export type PushPermissionLine = "none" | "turn-on" | "blocked";

/**
 * The quiet line in the notification settings and panel. "turn-on": the
 * system dialog can still show (an iPhone that was never asked has no
 * notification switch in Settings). "blocked": only the system settings help.
 * The card answers do not hide it: it is not a prompt, and after two
 * "Not now" it is the only way back.
 */
export function pushPermissionLine(input: {
  device: PushDevice;
  permission: PushPermission | null;
  kangurNotificationsOn: boolean;
  answers: PushAskState | null;
}): PushPermissionLine {
  const { device, permission, answers } = input;
  if (!isPhone(device.platformOS)) return "none";
  if (!permission || !answers || !input.kangurNotificationsOn) return "none";
  if (permission.status === "granted") return "none";
  return canShowSystemDialog(permission, device, answers) ? "turn-on" : "blocked";
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

/** Reads what `serializePushAnswers` wrote; anything else counts as no answers. */
export function parsePushAnswers(raw: string | null): PushAskState {
  if (!raw) return NO_PUSH_ANSWERS;
  try {
    const value = JSON.parse(raw) as Partial<PushAskState> | null;
    const lastDeclinedAtMs =
      typeof value?.lastDeclinedAtMs === "number" &&
      Number.isFinite(value.lastDeclinedAtMs)
        ? value.lastDeclinedAtMs
        : null;
    return {
      declines: count(value?.declines),
      lastDeclinedAtMs,
      systemAsks: count(value?.systemAsks),
    };
  } catch {
    return NO_PUSH_ANSWERS;
  }
}

export function serializePushAnswers(answers: PushAskState): string {
  return JSON.stringify(answers);
}
