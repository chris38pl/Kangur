import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance, Platform } from "react-native";

/**
 * App theme chosen in Profil › Motyw aplikacji.
 * - `light`: always light (default, owner decision 14 XII 2026),
 * - `dark`: always dark,
 * - `system`: follows the phone setting.
 */
export type ThemePreference = "light" | "dark" | "system";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"];

/** Survives logout, like the UI language: a device preference. */
export const THEME_PREFERENCE_STORAGE_KEY = "kangur.themePreference";

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "light";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

let current: ThemePreference = DEFAULT_THEME_PREFERENCE;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * Native parts (system dialogs, iOS keyboard, Android system bars) follow the app's
 * choice. `unspecified` hands control back to the phone setting. Web has no override.
 */
function applyToNative(preference: ThemePreference): void {
  if (Platform.OS === "web") return;
  try {
    Appearance.setColorScheme(preference === "system" ? "unspecified" : preference);
  } catch {
    // Older native module or a test environment: the app UI still switches in JS.
  }
}

export function getThemePreference(): ThemePreference {
  return current;
}

export function subscribeThemePreference(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setThemePreference(preference: ThemePreference): void {
  if (preference === current) return;
  current = preference;
  applyToNative(preference);
  notify();
  AsyncStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, preference).catch(() => {
    // Best-effort: the choice still applies until the app restarts.
  });
}

let loading: Promise<void> | null = null;

/**
 * Reads the stored choice once per JS process. Called at module load of the root
 * layout, so it settles under the brand splash before any screen is revealed.
 */
export function loadThemePreference(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
        if (isThemePreference(raw) && raw !== current) {
          current = raw;
          notify();
        }
      } catch {
        // Keep the default.
      }
      applyToNative(current);
    })();
  }
  return loading;
}
