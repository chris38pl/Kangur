import type { PrismaClient } from "@prisma/client";

import {
  clientSupports,
  normalizeClientVersion,
  type ClientFeature,
} from "@/lib/clientVersion";
import type { DomainEvent } from "@/lib/events/DomainEventBus";
import { domainEventBus } from "@/lib/events/DomainEventBus";
import {
  pushProvider,
  type PushMessage,
  type PushProvider,
} from "@/lib/notifications/PushProvider";
import { prisma } from "@/lib/prisma";

type NotificationCreated = Extract<DomainEvent, { type: "NotificationCreated" }>;

/** Notification types a device gets as a push only from this app version (PushDevice.appVersion). */
const PUSH_FEATURE_BY_TYPE: Partial<Record<string, ClientFeature>> = {
  WORKSPACE_MEMBER_JOINED: "memberJoinedNotifications",
};

export function deviceGetsPush(
  notificationType: string,
  appVersion: string | null,
): boolean {
  const feature = PUSH_FEATURE_BY_TYPE[notificationType];
  return !feature || clientSupports(normalizeClientVersion(appVersion), feature);
}

/**
 * What the app gets with a push. `type` since 8 XII 2026: "someone joined" and "list
 * removed" share the payload type WORKSPACE, and app 1.0.11 opens the joined space by it.
 * Older apps read only the other fields, which stay as they were.
 */
export function pushDataFor(event: NotificationCreated): PushMessage["data"] {
  return {
    notificationId: event.notificationId,
    type: event.notificationType,
    payloadType: event.payloadType,
    payloadSchemaVersion: event.payloadSchemaVersion,
    payload: event.payload,
  };
}

export type PushHandlerDeps = {
  db: { pushDevice: Pick<PrismaClient["pushDevice"], "findMany" | "updateMany"> };
  push: PushProvider;
};

/**
 * Reacts to NotificationCreatedEvent only - never called from NotificationRepository.
 */
export async function handleNotificationCreated(
  event: NotificationCreated,
  deps: PushHandlerDeps = { db: prisma, push: pushProvider },
): Promise<void> {
  const devices = await deps.db.pushDevice.findMany({
    where: {
      userId: event.recipientUserId,
      disabledAt: null,
    },
    select: { expoToken: true, appVersion: true },
  });

  const tokens = devices
    .filter((d) => deviceGetsPush(event.notificationType, d.appVersion))
    .map((d) => d.expoToken)
    .filter(Boolean);
  if (tokens.length === 0) return;

  const result = await deps.push.send({
    tokens,
    title: event.title,
    body: event.body,
    data: pushDataFor(event),
  });

  if (result.notRegisteredTokens.length > 0) {
    await deps.db.pushDevice.updateMany({
      where: {
        expoToken: { in: result.notRegisteredTokens },
        disabledAt: null,
      },
      data: { disabledAt: new Date() },
    });
  }
}

export function registerPushHandler(): void {
  domainEventBus.subscribe("NotificationCreated", async (event) => {
    if (event.type !== "NotificationCreated") return;
    await handleNotificationCreated(event);
  });
}
