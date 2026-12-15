import { useSyncExternalStore } from "react";
import { useColorScheme as useSystemColorScheme } from "react-native";

import {
  getThemePreference,
  subscribeThemePreference,
  type ThemePreference,
} from "./theme-preference";

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    subscribeThemePreference,
    getThemePreference,
    getThemePreference,
  );
}

/** The scheme the app draws with: the stored choice, or the phone's for `system`. */
export function useAppColorScheme(): "light" | "dark" {
  const preference = useThemePreference();
  const system = useSystemColorScheme();
  if (preference === "system") return system === "dark" ? "dark" : "light";
  return preference;
}
