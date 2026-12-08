/**
 * Admin panel "Teraz w aplikacji": who is in the app now, how to name them, and who
 * used which phone and version in the last 7 days. Pure: no database, tests in
 * presenceRules.test.ts.
 */

import { compareVersions } from "@/lib/clientVersion";
import { isPrivateRelayEmail, resolveDisplayName } from "@/lib/names/displayName";

import { addDays, dayShort, warsawDay, warsawTime } from "./overviewRules";

/**
 * What the admin sees: the name people see in Kangur with the last-name letter, else the
 * e-mail. Apple's relay address says nothing, so it is not shown.
 */
export function personName(user: {
  displayName: string | null;
  lastNameInitial: string | null;
  email: string;
}): string {
  const name = resolveDisplayName(user);
  if (name) return user.lastNameInitial ? `${name} ${user.lastNameInitial}.` : name;
  return isPrivateRelayEmail(user.email) ? "Bez imienia (Apple)" : user.email;
}

/** The label next to a name. Ordinary accounts have none. */
export function accountTagLabel(tag: string): string | null {
  switch (tag) {
    case "own":
      return "Moje";
    case "test":
      return "Test";
    case "store_review":
      return "Recenzja";
    default:
      return null;
  }
}

/** "Teraz w aplikacji" counts a request in the last 5 minutes. */
export const NOW_WINDOW_MS = 5 * 60 * 1000;
/** lastSeenAt is written at most every 2 minutes, so a fresher one means "now". */
export const NOW_EXACT_MS = 2 * 60 * 1000;
/** A shopping session older than this was left open, not shopped. */
export const SHOPPING_OPEN_MS = 3 * 60 * 60 * 1000;
/** The card asks again this often. */
export const PRESENCE_REFRESH_MS = 30 * 1000;

/** "teraz" or "4 min temu", for the last 5 minutes. */
export function nowLabel(lastSeenAt: Date, now: Date): string {
  const age = Math.max(0, now.getTime() - lastSeenAt.getTime());
  if (age < NOW_EXACT_MS) return "teraz";
  return `${Math.floor(age / 60_000)} min temu`;
}

/** "teraz", "12 min temu", "dziś 7:50", "wczoraj 23:10", "3 XII" or "nie wiadomo". */
export function lastSeenLabel(lastSeenAt: Date | null, now: Date): string {
  if (!lastSeenAt) return "nie wiadomo";
  const age = now.getTime() - lastSeenAt.getTime();
  if (age < NOW_EXACT_MS) return "teraz";
  if (age < 60 * 60_000) return `${Math.floor(age / 60_000)} min temu`;
  const day = warsawDay(lastSeenAt);
  const today = warsawDay(now);
  if (day === today) return `dziś ${warsawTime(lastSeenAt)}`;
  if (day === addDays(today, -1)) return `wczoraj ${warsawTime(lastSeenAt)}`;
  const label = dayShort(day);
  return day.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${day.slice(0, 4)}`;
}

const PLATFORM_LABEL: Record<string, string> = {
  ios: "iPhone",
  android: "Android",
  web: "Przeglądarka",
  other: "Inne",
};

export function platformLabel(platform: string | null | undefined): string | null {
  if (!platform) return null;
  return PLATFORM_LABEL[platform.toLowerCase()] ?? null;
}

/** "iPhone, 1.0.10", "Android" or "". */
export function deviceLabel(platform: string | null, version: string | null): string {
  return [platformLabel(platform), version].filter(Boolean).join(", ");
}

/** "MZ" from "Marta Zielińska", "K" from "kasia@…". */
export function initials(name: string): string {
  const words = name
    .replace(/@.*$/, "")
    .split(/[\s._-]+/)
    .filter((word) => /\p{L}/u.test(word));
  const letters = words.slice(0, 2).map((word) => [...word.replace(/[^\p{L}]/gu, "")][0] ?? "");
  return letters.join("").toLocaleUpperCase("pl-PL") || "?";
}

/** One of the four avatar colours, always the same for one person. */
export function avatarTone(id: string): 0 | 1 | 2 | 3 {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (hash % 4) as 0 | 1 | 2 | 3;
}

export type ActiveDevice = {
  /** From lastSeenPlatform, else the newest push device. */
  platform: string | null;
  version: string | null;
};

export type DeviceSplit = {
  people: number;
  ios: number;
  android: number;
  /** A browser, another system, or nothing known. */
  otherPlatform: number;
  /** The newest version anyone has, or APP_LATEST_VERSION when nobody has it yet. */
  latestVersion: string | null;
  /** True when someone has a version above APP_LATEST_VERSION (TestFlight, a test build). */
  latestIncludesNewer: boolean;
  onLatest: number;
  older: number;
  unknownVersion: number;
};

/**
 * Phones and versions of the people active in the last 7 days. Without a configured
 * latest version, the newest one seen is the latest.
 */
export function splitDevices(
  devices: readonly ActiveDevice[],
  configuredLatest: string | null,
): DeviceSplit {
  let ios = 0;
  let android = 0;
  for (const { platform } of devices) {
    if (platform === "ios") ios += 1;
    else if (platform === "android") android += 1;
  }

  const versions = devices
    .map((device) => device.version)
    .filter((version): version is string => !!version && compareVersions(version, version) === 0);
  const newestSeen = versions.reduce<string | null>(
    (best, version) => (best === null || compareVersions(version, best) === 1 ? version : best),
    null,
  );
  const configured =
    configuredLatest && compareVersions(configuredLatest, configuredLatest) === 0
      ? configuredLatest
      : null;
  const latest = configured ?? newestSeen;

  let onLatest = 0;
  let older = 0;
  for (const version of versions) {
    if (latest !== null && compareVersions(version, latest) !== -1) onLatest += 1;
    else older += 1;
  }

  return {
    people: devices.length,
    ios,
    android,
    otherPlatform: devices.length - ios - android,
    latestVersion: latest,
    latestIncludesNewer:
      latest !== null && versions.some((version) => compareVersions(version, latest) === 1),
    onLatest,
    older,
    unknownVersion: devices.length - versions.length,
  };
}
