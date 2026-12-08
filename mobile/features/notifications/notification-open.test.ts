/**
 * "Nowa osoba dołączyła" opens the Space screen of the space someone joined (8 XII 2026).
 * Before, its push opened nothing (the push had no type) and the notification list opened
 * the active space, which could be another one.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  PUSH_WITHOUT_TYPE,
  joinedSpaceTarget,
  notificationFromPushData,
} from "./notification-open.ts";

const NOW = "2026-12-08T18:00:00.000Z";

const joinedPayload = {
  workspaceId: "w-dzialka",
  workspaceName: "Działka",
  workspaceIcon: "tree",
  invitationId: "inv-1",
  memberUserId: "ola",
  memberDisplayName: "Ola",
  memberHasName: true,
};

/** Push data as the server sends it since 8 XII 2026 (pushDataFor in the backend). */
const joinedPush = {
  notificationId: "n-joined",
  type: "WORKSPACE_MEMBER_JOINED",
  payloadType: "WORKSPACE",
  payloadSchemaVersion: 1,
  payload: joinedPayload,
};

/** The same notification from the notification list. */
const joinedRow = {
  type: "WORKSPACE_MEMBER_JOINED",
  workspaceId: "w-dzialka",
  payload: joinedPayload,
};

/** Spaces of Kasia: Dom Krawców is active, Ola joined Działka. */
const kasiasSpaces = [{ id: "w-dom" }, { id: "w-dzialka" }];

/** Pushes every app version gets; each opens by its payload type, not by its type. */
const otherPushes = [
  {
    notificationId: "n-invite",
    type: "WORKSPACE_INVITATION",
    payloadType: "INVITE",
    payloadSchemaVersion: 1,
    payload: { invitationId: "inv-2", workspaceId: "w-sasiedzi" },
  },
  {
    notificationId: "n-list",
    type: "SHOPPING_LIST_CREATED",
    payloadType: "LIST",
    payloadSchemaVersion: 1,
    payload: { listId: "l-1", workspaceId: "w-dom" },
  },
  {
    notificationId: "n-shop",
    type: "SHOPPING_STARTED",
    payloadType: "SHOPPING",
    payloadSchemaVersion: 1,
    payload: { listId: "l-1", screen: "shop", workspaceId: "w-dom" },
  },
  {
    notificationId: "n-finish",
    type: "SHOPPING_FINISHED",
    payloadType: "SHOPPING",
    payloadSchemaVersion: 1,
    payload: { listId: "l-1", screen: "finish", workspaceId: "w-dom" },
  },
  {
    notificationId: "n-removed",
    type: "SHOPPING_LIST_DELETED",
    payloadType: "WORKSPACE",
    payloadSchemaVersion: 1,
    payload: { listId: "l-2", workspaceId: "w-dom" },
  },
];

const withoutType = (data: Record<string, unknown>) => {
  const { type: _type, ...rest } = data;
  return rest;
};

describe("a tapped push", () => {
  it("reads the notification type the server sends", () => {
    const notification = notificationFromPushData("req-1", joinedPush, NOW);
    assert.equal(notification?.type, "WORKSPACE_MEMBER_JOINED");
    assert.equal(notification?.id, "n-joined");
    assert.equal(notification?.payloadType, "WORKSPACE");
    assert.deepEqual(notification?.payload, joinedPayload);
  });

  it("from an older server, without a type, opens by its payload type as before", () => {
    const notification = notificationFromPushData("req-1", withoutType(joinedPush), NOW);
    assert.equal(notification?.type, PUSH_WITHOUT_TYPE);
    assert.equal(notification?.payloadType, "WORKSPACE");
    // Never taken for another type: before 8 XII 2026 every push was "SHOPPING_STARTED" here.
    assert.equal(joinedSpaceTarget(notification!, kasiasSpaces), null);
  });

  it("ignores a type that is not text", () => {
    const notification = notificationFromPushData(
      "req-1",
      { ...joinedPush, type: 7 },
      NOW,
    );
    assert.equal(notification?.type, PUSH_WITHOUT_TYPE);
  });

  it("keeps the id, payload type and payload of every other push, with or without a type", () => {
    for (const data of otherPushes) {
      for (const sent of [data, withoutType(data)]) {
        const notification = notificationFromPushData("req-1", sent, NOW);
        assert.equal(notification?.id, data.notificationId);
        assert.equal(notification?.payloadType, data.payloadType);
        assert.equal(notification?.payloadSchemaVersion, 1);
        assert.deepEqual(notification?.payload, data.payload);
        // None of them goes to a space: they keep opening their own screens.
        assert.equal(joinedSpaceTarget(notification!, kasiasSpaces), null, data.type);
      }
    }
  });

  it("uses the push request id when the server named no notification", () => {
    const { notificationId: _id, ...data } = joinedPush;
    assert.equal(notificationFromPushData("req-9", data, NOW)?.id, "req-9");
  });

  it("is no notification without a payload type", () => {
    assert.equal(notificationFromPushData("req-1", { type: "WORKSPACE_MEMBER_JOINED" }, NOW), null);
    assert.equal(notificationFromPushData("req-1", {}, NOW), null);
  });

  it("is read and its time is the time of the tap", () => {
    const notification = notificationFromPushData("req-1", joinedPush, NOW);
    assert.equal(notification?.status, "READ");
    assert.equal(notification?.createdAt, NOW);
    assert.equal(notification?.readAt, NOW);
  });
});

describe("Nowa osoba dołączyła", () => {
  it("in the notification list opens the space someone joined, not the active one", () => {
    assert.deepEqual(joinedSpaceTarget(joinedRow, kasiasSpaces), {
      kind: "space",
      workspaceId: "w-dzialka",
    });
  });

  it("as a push opens the space named in its payload", () => {
    const notification = notificationFromPushData("req-1", joinedPush, NOW)!;
    assert.equal(notification.workspaceId, null);
    assert.deepEqual(joinedSpaceTarget(notification, kasiasSpaces), {
      kind: "space",
      workspaceId: "w-dzialka",
    });
  });

  it("opens Start when the user is no longer in that space", () => {
    assert.deepEqual(joinedSpaceTarget(joinedRow, [{ id: "w-dom" }]), { kind: "start" });
    assert.deepEqual(joinedSpaceTarget(joinedRow, []), { kind: "start" });
  });

  it("trusts the notification while the list of spaces is not loaded", () => {
    assert.deepEqual(joinedSpaceTarget(joinedRow, undefined), {
      kind: "space",
      workspaceId: "w-dzialka",
    });
  });

  it("keeps the active space when the notification names none", () => {
    assert.deepEqual(
      joinedSpaceTarget({ ...joinedRow, workspaceId: null, payload: {} }, kasiasSpaces),
      { kind: "space", workspaceId: null },
    );
    assert.deepEqual(
      joinedSpaceTarget({ ...joinedRow, workspaceId: null, payload: null }, kasiasSpaces),
      { kind: "space", workspaceId: null },
    );
  });

  it("prefers the space field of the list over the payload", () => {
    assert.deepEqual(
      joinedSpaceTarget(
        { ...joinedRow, payload: { ...joinedPayload, workspaceId: "w-dom" } },
        kasiasSpaces,
      ),
      { kind: "space", workspaceId: "w-dzialka" },
    );
  });
});
