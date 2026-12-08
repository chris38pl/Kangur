import assert from "node:assert/strict";
import test from "node:test";

import {
  notificationListId,
  notificationsWithGoneList,
  type ListTarget,
  type NotificationTargetRow,
} from "./goneListTargets.ts";

const HOME = "ws-home";

function row(
  id: string,
  payloadType: NotificationTargetRow["payloadType"],
  listId?: string,
): NotificationTargetRow {
  return { id, payloadType, payload: listId ? { listId, workspaceId: HOME } : { workspaceId: HOME } };
}

function list(id: string, status: ListTarget["status"], workspaceId = HOME): ListTarget {
  return { id, status, workspaceId };
}

test("a list created and deleted at once: its notification is gone", () => {
  const rows = [row("n1", "LIST", "l1")];
  assert.deepEqual(notificationsWithGoneList(rows, [list("l1", "deleted")], new Set([HOME])), ["n1"]);
});

test("open and finished lists still open: their notifications stay", () => {
  const rows = [row("n1", "LIST", "l1"), row("n2", "SHOPPING", "l2"), row("n3", "SHOPPING", "l2")];
  const lists = [list("l1", "active"), list("l2", "archived")];
  assert.deepEqual(notificationsWithGoneList(rows, lists, new Set([HOME])), []);
});

test("shopping started or finished on a list deleted later is gone too", () => {
  const rows = [row("n1", "SHOPPING", "l1"), row("n2", "SHOPPING", "l1")];
  assert.deepEqual(notificationsWithGoneList(rows, [list("l1", "deleted")], new Set([HOME])), ["n1", "n2"]);
});

test("a list that no longer exists at all is gone", () => {
  assert.deepEqual(notificationsWithGoneList([row("n1", "LIST", "l9")], [], new Set([HOME])), ["n1"]);
});

test("after leaving the household its lists no longer open", () => {
  const rows = [row("n1", "LIST", "l1"), row("n2", "LIST", "l2")];
  const lists = [list("l1", "active", "ws-left"), list("l2", "active")];
  assert.deepEqual(notificationsWithGoneList(rows, lists, new Set([HOME])), ["n1"]);
});

test("invitations and 'list deleted' open no list and always stay", () => {
  const rows = [
    { id: "n1", payloadType: "INVITE" as const, payload: { invitationId: "i1", workspaceId: "ws-other" } },
    { id: "n2", payloadType: "WORKSPACE" as const, payload: { listId: "l1", workspaceId: HOME } },
  ];
  assert.deepEqual(notificationsWithGoneList(rows, [list("l1", "deleted")], new Set([HOME])), []);
});

test("listId is read only from list and shopping payloads, and only as text", () => {
  assert.equal(notificationListId(row("n", "LIST", "l1")), "l1");
  assert.equal(notificationListId(row("n", "SHOPPING", "l1")), "l1");
  assert.equal(notificationListId(row("n", "WORKSPACE", "l1")), null);
  assert.equal(notificationListId(row("n", "LIST")), null);
  assert.equal(notificationListId({ payloadType: "LIST", payload: { listId: 7 } }), null);
  assert.equal(notificationListId({ payloadType: "LIST", payload: null }), null);
  assert.equal(notificationListId({ payloadType: "LIST", payload: ["l1"] }), null);
  assert.equal(notificationListId({ payloadType: "LIST", payload: { listId: "" } }), null);
});
