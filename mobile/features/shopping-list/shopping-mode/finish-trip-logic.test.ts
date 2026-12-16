import assert from "node:assert/strict";
import test from "node:test";

import {
  AUTO_FINISH_DELAY_MS,
  countdownShare,
  everythingTicked,
  finishActorFromNotifications,
  finishTriggerFor,
  finishedTripCounts,
  openItems,
  secondsLeft,
} from "./finish-trip-logic.ts";

const item = (status: "pending" | "bought" | "unavailable" | "removed") => ({
  status,
});

test("the trip ends by itself only when every product is ticked", () => {
  assert.equal(everythingTicked([item("bought"), item("unavailable")]), true);
  assert.equal(everythingTicked([item("bought"), item("pending")]), false);
  // A removed product is not on the list any more.
  assert.equal(everythingTicked([item("bought"), item("removed")]), true);
});

test("an empty list never ends by itself", () => {
  assert.equal(everythingTicked([]), false);
  assert.equal(everythingTicked([item("removed")]), false);
});

test("open products are the ones nobody ticked", () => {
  assert.deepEqual(
    openItems([item("pending"), item("bought"), item("pending"), item("removed")]),
    [item("pending"), item("pending")],
  );
});

test("finishing with open products counts them as Nie było", () => {
  assert.deepEqual(
    finishedTripCounts([
      item("bought"),
      item("bought"),
      item("unavailable"),
      item("pending"),
      item("pending"),
      item("removed"),
    ]),
    { itemCount: 5, boughtCount: 2, unavailableCount: 3, openCount: 2 },
  );
});

test("analytics tells a countdown from a tap, and a tap with open products", () => {
  assert.equal(finishTriggerFor({ auto: true, openCount: 0 }), "auto");
  assert.equal(finishTriggerFor({ auto: false, openCount: 0 }), "manual");
  assert.equal(finishTriggerFor({ auto: false, openCount: 3 }), "manual_open");
});

test("the second shopper learns who finished from the newest notification", () => {
  const finished = (listId: string, name: string, createdAt: string) => ({
    type: "SHOPPING_FINISHED",
    createdAt,
    payload: { listId, actorDisplayName: name },
  });
  const now = Date.parse("2026-12-14T11:05:00.000Z");
  assert.equal(
    finishActorFromNotifications(
      [
        finished("list_1", "Kasia", "2026-12-14T10:50:00.000Z"),
        finished("list_2", "Tomek", "2026-12-14T11:00:00.000Z"),
        finished("list_1", "Ola", "2026-12-14T11:04:00.000Z"),
        {
          type: "SHOPPING_STARTED",
          createdAt: "2026-12-14T11:05:00.000Z",
          payload: { listId: "list_1", actorDisplayName: "Ktoś" },
        },
      ],
      "list_1",
      now,
    ),
    "Ola",
  );
});

test("a finish from an earlier trip does not name anyone (list brought back from History)", () => {
  const now = Date.parse("2026-12-14T11:05:00.000Z");
  const old = {
    type: "SHOPPING_FINISHED",
    createdAt: "2026-12-10T18:00:00.000Z",
    payload: { listId: "list_1", actorDisplayName: "Tomek" },
  };
  assert.equal(finishActorFromNotifications([old], "list_1", now), null);
  // 29 minutes ago still counts (a phone clock a bit off).
  const recent = { ...old, createdAt: "2026-12-14T10:36:00.000Z" };
  assert.equal(finishActorFromNotifications([old, recent], "list_1", now), "Tomek");
});

test("no finish notification means no name", () => {
  const now = Date.parse("2026-12-14T09:05:00.000Z");
  assert.equal(finishActorFromNotifications([], "list_1", now), null);
  assert.equal(
    finishActorFromNotifications(
      [
        {
          type: "SHOPPING_FINISHED",
          createdAt: "2026-12-14T09:00:00.000Z",
          payload: { listId: "list_1", actorDisplayName: "  " },
        },
        { type: "SHOPPING_FINISHED", createdAt: "2026-12-14T09:00:00.000Z", payload: null },
        {
          type: "SHOPPING_FINISHED",
          createdAt: "not a date",
          payload: { listId: "list_1", actorDisplayName: "Ola" },
        },
      ],
      "list_1",
      now,
    ),
    null,
  );
});

test("the countdown shows whole seconds: 5, 4, 3, 2, 1", () => {
  const start = 1_000_000;
  const endsAt = start + AUTO_FINISH_DELAY_MS;
  assert.equal(secondsLeft(endsAt, start), 5);
  assert.equal(secondsLeft(endsAt, start + 1), 5);
  assert.equal(secondsLeft(endsAt, start + 1_000), 4);
  assert.equal(secondsLeft(endsAt, start + 4_999), 1);
  assert.equal(secondsLeft(endsAt, start + 5_000), 0);
  assert.equal(secondsLeft(endsAt, start + 9_000), 0);
});

test("the countdown line shrinks from full to empty", () => {
  const start = 2_000_000;
  const endsAt = start + AUTO_FINISH_DELAY_MS;
  assert.equal(countdownShare(endsAt, start), 1);
  assert.equal(countdownShare(endsAt, start + 2_500), 0.5);
  assert.equal(countdownShare(endsAt, start + 6_000), 0);
  assert.equal(countdownShare(endsAt, start - 1_000), 1);
});
