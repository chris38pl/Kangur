import { useAuth } from "@clerk/clerk-expo";
import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { Analytics } from "@/lib/analytics";
import { createOncePerRun, pushOpenedKind } from "@/lib/analytics/product-events";

import { registerPushDevice } from "./api";
import { navigateFromNotification } from "./navigate";
import { describePushFailure, type PushRegisterStage } from "./push-error";
import { ensureAndroidChannel } from "./push-permission";
import { reportPushFailure } from "./push-report";
import { refreshPushPermission, usePushPermission } from "./push-state";
import type { AppNotification } from "./schemas";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function platform(): "ios" | "android" {
  return Platform.OS === "ios" ? "ios" : "android";
}

/** One `push_registered` per app run and outcome, though it retries on every return. */
const registeredOnce = createOncePerRun();

function notificationFromPushData(
  id: string,
  data: Record<string, unknown>,
): AppNotification | null {
  const payloadType = data.payloadType;
  if (typeof payloadType !== "string") return null;

  return {
    id:
      typeof data.notificationId === "string" ? data.notificationId : id,
    type: "SHOPPING_STARTED",
    status: "READ",
    title: "",
    body: "",
    actorUserId: null,
    workspaceId: null,
    sourceId: null,
    payloadType: payloadType as AppNotification["payloadType"],
    payloadSchemaVersion:
      typeof data.payloadSchemaVersion === "number"
        ? data.payloadSchemaVersion
        : 1,
    payload: data.payload,
    createdAt: new Date().toISOString(),
    readAt: new Date().toISOString(),
  };
}

/**
 * Sends this phone's push token to the server. True when done or when there
 * is nothing to send (simulator); false means "try again on the next return".
 * Failures go to Sentry without the token (reportPushFailure).
 */
async function registerThisPhone(
  getToken: () => Promise<string | null>,
): Promise<boolean> {
  if (!Device.isDevice) {
    if (__DEV__) {
      console.info("[notifications]", "PushRegisterSkipped", {
        reason: "no-device",
      });
    }
    return true;
  }

  let stage: PushRegisterStage = "channel";
  try {
    await ensureAndroidChannel();

    stage = "push_token";
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    const push = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    stage = "server";
    const token = await getToken();
    if (!token) return false;

    await registerPushDevice(token, {
      expoToken: push.data,
      platform: platform(),
      appVersion: Constants.expoConfig?.version,
    });
    if (registeredOnce("ok")) {
      Analytics.track("push_registered", { ok: true, platform: platform() });
    }
    return true;
  } catch (error) {
    const failure = describePushFailure(stage, error);
    reportPushFailure(failure);
    // Stage and error code only (scrubbed in push-error.ts), never the token.
    if (registeredOnce(`${failure.stage}:${failure.code}`)) {
      Analytics.track("push_registered", {
        ok: false,
        platform: platform(),
        stage: failure.stage,
        code: failure.code,
      });
    }
    return false;
  }
}

/**
 * Registers this phone for pushes once the system allows notifications, and
 * handles notification taps. It never asks: the Home card does that
 * (PushPromptCard), after the person taps "Turn on". On every return to the
 * app the permission is read again, so a switch flipped in the system settings
 * registers the phone at once, without a restart.
 */
export function usePushRegistration(enabled: boolean) {
  const { getToken, isSignedIn, userId } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const lastResponseId = useRef<string | null>(null);
  const registeredFor = useRef<string | null>(null);
  const registering = useRef(false);
  /** Account and permission read of the last attempt: one try per read. */
  const lastAttempt = useRef<{ userId: string; readAt: number } | null>(null);
  /** Bumped when an attempt ends, so a switch of account meanwhile is not lost. */
  const [attemptsDone, setAttemptsDone] = useState(0);

  const active = enabled && Boolean(isSignedIn);
  const permission = usePushPermission(active);
  const granted = permission.data?.status === "granted";
  const readAt = permission.dataUpdatedAt;

  useEffect(() => {
    if (!active) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshPushPermission(queryClient);
    });
    return () => subscription.remove();
  }, [active, queryClient]);

  useEffect(() => {
    if (isSignedIn) return;
    registeredFor.current = null;
    lastAttempt.current = null;
  }, [isSignedIn]);

  // `readAt` changes on every fresh read: a failed attempt retries on return.
  // One attempt at a time; when it ends, the effect runs again for the account
  // signed in now (it may have changed meanwhile).
  useEffect(() => {
    if (!active || !granted || !userId) return;
    if (registeredFor.current === userId || registering.current) return;
    const previous = lastAttempt.current;
    if (previous?.userId === userId && previous.readAt === readAt) return;

    lastAttempt.current = { userId, readAt };
    registering.current = true;
    void registerThisPhone(getToken)
      .then((done) => {
        if (done) registeredFor.current = userId;
      })
      .finally(() => {
        registering.current = false;
        setAttemptsDone((count) => count + 1);
      });
  }, [active, granted, userId, readAt, getToken, attemptsDone]);

  useEffect(() => {
    const handleResponse = (
      response: Notifications.NotificationResponse,
    ) => {
      const id = response.notification.request.identifier;
      if (lastResponseId.current === id) return;
      lastResponseId.current = id;

      const data = response.notification.request.content.data as Record<
        string,
        unknown
      >;
      Analytics.track("push_opened", {
        kind: pushOpenedKind(data ?? {}),
        platform: platform(),
      });
      const synthetic = notificationFromPushData(id, data ?? {});
      if (!synthetic) return;
      navigateFromNotification(router, synthetic);
    };

    const sub = Notifications.addNotificationResponseReceivedListener(
      handleResponse,
    );

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handleResponse(response);
    });

    return () => sub.remove();
  }, [router]);
}
