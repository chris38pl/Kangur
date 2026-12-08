/**
 * The push carries the notification type (8 XII 2026): "someone joined" and "list removed"
 * share the payload type WORKSPACE, and app 1.0.11 opens the joined space by the type.
 * The fields older apps read stay exactly as they were.
 */
import assert from "node:assert/strict";
import test from "node:test";

import type { DomainEvent } from "@/lib/events/DomainEventBus";
import type { PushMessage } from "@/lib/notifications/PushProvider";

import { handleNotificationCreated } from "./pushHandler";

type NotificationCreated = Extract<DomainEvent, { type: "NotificationCreated" }>;

type Device = {
  userId: string;
  expoToken: string;
  appVersion: string | null;
  disabledAt: Date | null;
};

const KASIA_NEW = "ExponentPushToken[kasia-1-0-11]";
const KASIA_OLD = "ExponentPushToken[kasia-1-0-8]";
const KASIA_GONE = "ExponentPushToken[kasia-removed-app]";

/** In-memory stand-in for prisma.pushDevice: findMany and updateMany as the handler calls them. */
function fakeDb(devices: Device[]) {
  const turnedOff: string[] = [];
  return {
    turnedOff,
    pushDevice: {
      async findMany(args: { where: { userId: string } }) {
        return devices
          .filter((d) => d.userId === args.where.userId && d.disabledAt === null)
          .map(({ expoToken, appVersion }) => ({ expoToken, appVersion }));
      },
      async updateMany(args: { where: { expoToken: { in: string[] } } }) {
        turnedOff.push(...args.where.expoToken.in);
        return { count: args.where.expoToken.in.length };
      },
    },
  };
}

/** Records what would go to Expo; the tokens in `notRegistered` come back as removed apps. */
function fakePush(notRegistered: string[] = []) {
  const sent: PushMessage[] = [];
  return {
    sent,
    async send(message: PushMessage) {
      sent.push(message);
      return {
        notRegisteredTokens: message.tokens.filter((t) => notRegistered.includes(t)),
      };
    },
  };
}

const device = (expoToken: string, appVersion: string | null): Device => ({
  userId: "kasia",
  expoToken,
  appVersion,
  disabledAt: null,
});

const memberJoined: NotificationCreated = {
  type: "NotificationCreated",
  notificationId: "notif-joined",
  recipientUserId: "kasia",
  notificationType: "WORKSPACE_MEMBER_JOINED",
  title: "Dom Krawców",
  body: "Nowa osoba: Ola",
  payloadType: "WORKSPACE",
  payloadSchemaVersion: 1,
  payload: {
    workspaceId: "w-dom",
    workspaceName: "Dom Krawców",
    workspaceIcon: "home",
    invitationId: "inv-1",
    memberUserId: "ola",
    memberDisplayName: "Ola",
    memberHasName: true,
  },
};

const listRemoved: NotificationCreated = {
  type: "NotificationCreated",
  notificationId: "notif-removed",
  recipientUserId: "kasia",
  notificationType: "SHOPPING_LIST_DELETED",
  title: "Dom Krawców",
  body: "Ola usunęła listę Sobota",
  payloadType: "WORKSPACE",
  payloadSchemaVersion: 1,
  payload: { listId: "l-1", listName: "Sobota", listEmoji: "🛒", workspaceId: "w-dom" },
};

test("someone joined: the push names its type next to the fields every app reads", async () => {
  const db = fakeDb([device(KASIA_NEW, "1.0.11")]);
  const push = fakePush();

  await handleNotificationCreated(memberJoined, { db: db as never, push });

  assert.equal(push.sent.length, 1);
  assert.deepEqual(push.sent[0]!.tokens, [KASIA_NEW]);
  assert.equal(push.sent[0]!.title, "Dom Krawców");
  assert.equal(push.sent[0]!.body, "Nowa osoba: Ola");
  assert.deepEqual(push.sent[0]!.data, {
    notificationId: "notif-joined",
    type: "WORKSPACE_MEMBER_JOINED",
    payloadType: "WORKSPACE",
    payloadSchemaVersion: 1,
    payload: memberJoined.payload,
  });
});

test("list removed has the same payload type, the type tells it apart", async () => {
  const db = fakeDb([device(KASIA_NEW, "1.0.11"), device(KASIA_OLD, "1.0.8")]);
  const push = fakePush();

  await handleNotificationCreated(listRemoved, { db: db as never, push });

  // Every app gets it, the old one too, with the fields it always read.
  assert.deepEqual(push.sent[0]!.tokens, [KASIA_NEW, KASIA_OLD]);
  const { type, ...oldFields } = push.sent[0]!.data;
  assert.equal(type, "SHOPPING_LIST_DELETED");
  assert.deepEqual(oldFields, {
    notificationId: "notif-removed",
    payloadType: "WORKSPACE",
    payloadSchemaVersion: 1,
    payload: listRemoved.payload,
  });
});

test("someone joined still skips apps before 1.0.9, and removed apps are turned off", async () => {
  const db = fakeDb([
    device(KASIA_NEW, "1.0.11"),
    device(KASIA_OLD, "1.0.8"),
    device(KASIA_GONE, "1.0.10"),
  ]);
  const push = fakePush([KASIA_GONE]);

  await handleNotificationCreated(memberJoined, { db: db as never, push });

  assert.deepEqual(push.sent[0]!.tokens, [KASIA_NEW, KASIA_GONE]);
  assert.deepEqual(db.turnedOff, [KASIA_GONE]);
});

test("nothing is sent when no app of the person may get it", async () => {
  const db = fakeDb([device(KASIA_OLD, "1.0.8")]);
  const push = fakePush();

  await handleNotificationCreated(memberJoined, { db: db as never, push });

  assert.equal(push.sent.length, 0);
});
