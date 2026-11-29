import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";

import type { PushPermission } from "./push-ask";

/**
 * The system side of notifications on a phone: read the permission, show the
 * system dialog, open the system settings. Web uses push-permission.web.ts so
 * expo-notifications stays out of the browser bundle.
 */

function toPushPermission(
  response: Notifications.NotificationPermissionsStatus,
): PushPermission {
  const raw: string = response.status;
  const status =
    raw === "granted" ? "granted" : raw === "denied" ? "denied" : "undetermined";
  return { status, canAskAgain: response.canAskAgain };
}

/** Android needs a channel before notifications can show at all. */
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "default",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function readPushPermission(): Promise<PushPermission> {
  return toPushPermission(await Notifications.getPermissionsAsync());
}

/** Shows the system dialog. Call only after the person tapped "Turn on". */
export async function askForPushPermission(): Promise<PushPermission> {
  await ensureAndroidChannel();
  return toPushPermission(await Notifications.requestPermissionsAsync());
}

/**
 * Android: Kangur's notification settings. iPhone (and Android without that
 * screen): Kangur's page in Settings, where "Notifications" is the first row.
 */
export async function openSystemNotificationSettings(): Promise<void> {
  const packageName = Application.applicationId;
  if (Platform.OS === "android" && packageName) {
    try {
      await Linking.sendIntent("android.settings.APP_NOTIFICATION_SETTINGS", [
        { key: "android.provider.extra.APP_PACKAGE", value: packageName },
      ]);
      return;
    } catch {
      // Fall back to the app page below.
    }
  }
  await Linking.openSettings();
}
