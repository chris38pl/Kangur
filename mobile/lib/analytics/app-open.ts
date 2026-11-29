import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, type AppStateStatus } from "react-native";

import { getAppBuildInfo } from "@/lib/app-build-info";

import { Analytics } from "./index";
import { isAnalyticsEnabled } from "./posthog";
import { appOpenedProps, LAST_OPENED_VERSION_KEY } from "./product-events";

/** Saved by every version: a phone that has it used Kangur before 1.0.9. */
const ACTIVE_WORKSPACE_KEY = "kangur.activeWorkspaceId";

let started = false;

/**
 * `app_opened` at start and on every return from the background, for returns
 * after 1, 7 and 30 days and daily actives. Our own event instead of PostHog's
 * `captureAppLifecycleEvents`: the SDK's "Application Opened" carries the link
 * that opened the app, and an invitation link holds its secret token.
 */
export function startAppOpenTracking(): void {
  if (started || !isAnalyticsEnabled()) return;
  started = true;
  void trackColdStart();

  let previous: AppStateStatus = AppState.currentState;
  AppState.addEventListener("change", (next) => {
    // iOS passes through "inactive" (control centre, system dialogs): only a
    // real stay in the background counts as leaving.
    if (next === "active" && previous === "background") {
      Analytics.track(
        "app_opened",
        appOpenedProps({
          coldStart: false,
          previousVersion: null,
          currentVersion: getAppBuildInfo().version,
          usedBefore: true,
        }),
      );
    }
    previous = next;
  });
}

async function trackColdStart(): Promise<void> {
  const currentVersion = getAppBuildInfo().version;
  let previousVersion: string | null = null;
  let usedBefore = false;
  try {
    previousVersion = await AsyncStorage.getItem(LAST_OPENED_VERSION_KEY);
    if (previousVersion == null) {
      usedBefore = (await AsyncStorage.getItem(ACTIVE_WORKSPACE_KEY)) != null;
    }
  } catch {
    // Storage unreadable: counted as a start without history.
  }
  Analytics.track(
    "app_opened",
    appOpenedProps({ coldStart: true, previousVersion, currentVersion, usedBefore }),
  );
  try {
    await AsyncStorage.setItem(LAST_OPENED_VERSION_KEY, currentVersion);
  } catch {
    // Next start reads it again.
  }
}
