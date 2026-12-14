import assert from "node:assert/strict";
import test from "node:test";

import { cronAuthorized } from "../../lib/cron/cronAuth.ts";
import {
  LIST_IDLE_MS,
  idleCleanupWindow,
  sessionFinishedAt,
} from "./idleListCleanup.ts";

const now = new Date("2026-12-20T03:00:00.000Z");

test("without a start date the cleanup does nothing (lists hanging before the release stay)", () => {
  assert.equal(idleCleanupWindow({ now, since: undefined }), null);
  assert.equal(idleCleanupWindow({ now, since: "  " }), null);
  assert.equal(idleCleanupWindow({ now, since: "not a date" }), null);
});

test("only lists changed after the release and untouched for a day", () => {
  const window = idleCleanupWindow({ now, since: "2026-12-16T10:00:00.000Z" });
  assert.ok(window);
  assert.equal(window.from.toISOString(), "2026-12-16T10:00:00.000Z");
  assert.equal(window.to.getTime(), now.getTime() - LIST_IDLE_MS);
  assert.equal(window.to.toISOString(), "2026-12-19T03:00:00.000Z");
});

test("the first night after the release closes nothing yet", () => {
  assert.equal(
    idleCleanupWindow({ now, since: "2026-12-19T12:00:00.000Z" }),
    null,
  );
});

test("a trip ends at its last change, never before it started", () => {
  const started = new Date("2026-12-18T17:00:00.000Z");
  const lastTick = new Date("2026-12-18T17:40:00.000Z");
  assert.equal(sessionFinishedAt(started, lastTick), lastTick);
  // Shopping mode opened after the last tick (nothing ticked since).
  const lateStart = new Date("2026-12-18T19:00:00.000Z");
  assert.equal(sessionFinishedAt(lateStart, lastTick), lateStart);
});

test("the cron answers only Vercel's call with the secret", () => {
  assert.equal(cronAuthorized("Bearer s3cret", "s3cret"), true);
  assert.equal(cronAuthorized("Bearer s3cret", " s3cret "), true);
  assert.equal(cronAuthorized("Bearer wrong", "s3cret"), false);
  assert.equal(cronAuthorized(null, "s3cret"), false);
  // No secret set: nobody gets in, not even with an empty bearer.
  assert.equal(cronAuthorized("Bearer ", undefined), false);
  assert.equal(cronAuthorized("Bearer ", ""), false);
});
