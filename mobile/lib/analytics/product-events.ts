import type {
  AiImportTarget,
  AuthMethod,
  AuthScreen,
  EventPropsMap,
  ListCreatedPath,
  PushOpenedKind,
  SignUpStep,
} from "@shared/analytics/events";

import type { OAuthNoSession } from "@/features/auth/oauth-outcome";

/**
 * Props of the app's analytics events, worked out from what the screens know.
 * Pure (no React Native, no PostHog), so `pnpm test:analytics` covers it. Only
 * ids, counts and kinds: never list or product text, addresses or tokens.
 */

/** Version of the app at its last start on this phone. */
export const LAST_OPENED_VERSION_KEY = "kangur.analytics.lastOpenedVersion.v1";

/**
 * `app_opened`. The first start ever on this phone has no saved version and no
 * workspace of an earlier version (1.0.8 and older did not save the version).
 */
export function appOpenedProps(input: {
  coldStart: boolean;
  previousVersion: string | null;
  currentVersion: string;
  /** Something an earlier start left behind (the active workspace). */
  usedBefore: boolean;
}): EventPropsMap["app_opened"] {
  if (!input.coldStart) return { cold_start: false, first_open: false };
  const updated =
    input.previousVersion != null && input.previousVersion !== input.currentVersion;
  return {
    cold_start: true,
    first_open: input.previousVersion == null && !input.usedBefore,
    ...(updated ? { updated_from: input.previousVersion! } : {}),
  };
}

/** Clerk's error code (e.g. `form_identifier_exists`), else `unknown`. */
export function clerkErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "unknown";
  const err = error as { errors?: { code?: unknown }[]; code?: unknown };
  const code = err.errors?.[0]?.code ?? err.code;
  return typeof code === "string" && /^[a-z0-9_]{1,64}$/i.test(code)
    ? code
    : "unknown";
}

/**
 * `sign_up_failed`: Clerk's code, or the reason the app set (`oauth_no_session`,
 * with why from `features/auth/oauth-outcome.ts`).
 */
export function signUpFailedProps(input: {
  method: AuthMethod;
  screen: AuthScreen;
  step: SignUpStep;
  error?: unknown;
  code?: string;
  noSession?: OAuthNoSession | null;
  elapsedMs?: number;
}): EventPropsMap["sign_up_failed"] {
  const why = input.noSession;
  return {
    method: input.method,
    screen: input.screen,
    step: input.step,
    code: input.code ?? clerkErrorCode(input.error),
    ...(why ? { reason: why.reason } : {}),
    ...(why?.browserError ? { browser_error: why.browserError } : {}),
    ...(why?.verification ? { verification: why.verification } : {}),
    ...(why?.missing ? { missing: why.missing } : {}),
    ...(input.elapsedMs != null && Number.isFinite(input.elapsedMs)
      ? { elapsed_ms: Math.max(0, Math.round(input.elapsedMs)) }
      : {}),
  };
}

/**
 * The way of the create-list sheet as `list_created` names it. Null for a way
 * that makes no list here (voice; "from history" makes it after the review).
 */
export function listCreatedPath(
  path: string,
  imageSource?: "camera" | "library",
): ListCreatedPath | null {
  switch (path) {
    case "empty":
      return "empty";
    case "photo":
    case "screenshot":
      return imageSource === "camera" ? "camera" : "gallery";
    case "clipboard":
      return "clipboard";
    case "describe":
      return "text";
    case "fromRecipe":
      return "recipe";
    default:
      return null;
  }
}

/**
 * `new` for a list just made by the create sheet or one with no products yet;
 * `existing` when the import adds to products already there. Products not
 * loaded yet on a list that is not new count as existing.
 */
export function aiImportTarget(input: {
  provisional: boolean;
  itemCount: number | undefined;
}): AiImportTarget {
  if (input.provisional) return "new";
  if (input.itemCount === undefined) return "existing";
  return input.itemCount > 0 ? "existing" : "new";
}

/** `shopping_finished` with how much of the list was bought. */
export function shoppingFinishedProps(input: {
  workspaceId: string;
  listId: string;
  itemCount: number;
  durationSec: number;
  unavailableCount: number;
  boughtCount?: number;
  /** How the trip ended (app 1.0.11). */
  trigger?: "manual" | "auto" | "manual_open";
  /** Products still open at a manual finish, now "Nie było". */
  openCount?: number;
}): EventPropsMap["shopping_finished"] {
  return {
    workspace_id: input.workspaceId,
    list_id: input.listId,
    item_count: input.itemCount,
    checked_count:
      input.boughtCount ?? Math.max(0, input.itemCount - input.unavailableCount),
    unavailable_count: input.unavailableCount,
    duration_sec: input.durationSec,
    ...(input.trigger ? { finish_trigger: input.trigger } : {}),
    ...(input.openCount !== undefined ? { open_count: input.openCount } : {}),
  };
}

/** What a tapped push was about, from its data (payloadType and payload). */
export function pushOpenedKind(data: Record<string, unknown>): PushOpenedKind {
  const payload =
    data.payload && typeof data.payload === "object"
      ? (data.payload as Record<string, unknown>)
      : {};
  switch (data.payloadType) {
    case "INVITE":
      return "invitation";
    case "SHOPPING":
      return payload.screen === "finish" ? "shopping_finished" : "shopping_started";
    case "LIST":
      return "list_created";
    case "WORKSPACE":
      // A deleted list names its list; someone joining does not.
      return typeof payload.listId === "string" ? "list_deleted" : "member_joined";
    default:
      return "other";
  }
}

/** True the first time a key is seen in this app run: one event per run and outcome. */
export function createOncePerRun(): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}
