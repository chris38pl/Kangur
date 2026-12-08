import assert from "node:assert/strict";
import test from "node:test";

import { isFinalListError, listAvailability } from "./list-availability.ts";

test("a deleted list says it is gone instead of loading forever", () => {
  // The products are never asked for after a 404, so they stay "pending".
  assert.equal(
    listAvailability({ status: "error", errorCode: "NOT_FOUND", hasList: false, itemsPending: true }),
    "gone",
  );
});

test("a list deleted while it is on screen is gone too", () => {
  assert.equal(
    listAvailability({ status: "error", errorCode: "NOT_FOUND", hasList: true, itemsPending: false }),
    "gone",
  );
});

test("a list past the Free history limit is locked, not loading", () => {
  assert.equal(
    listAvailability({
      status: "error",
      errorCode: "HISTORY_LIMIT_EXCEEDED",
      hasList: false,
      itemsPending: true,
    }),
    "locked",
  );
});

test("another error before the list showed: failed, with a way to try again", () => {
  assert.equal(
    listAvailability({ status: "error", errorCode: null, hasList: false, itemsPending: true }),
    "failed",
  );
  assert.equal(
    listAvailability({ status: "error", errorCode: "UNKNOWN", hasList: false, itemsPending: true }),
    "failed",
  );
});

test("a failed refresh keeps the list on screen", () => {
  assert.equal(
    listAvailability({ status: "error", errorCode: "NETWORK_ERROR", hasList: true, itemsPending: false }),
    "ready",
  );
});

test("loading until both the list and its products are there", () => {
  assert.equal(
    listAvailability({ status: "pending", errorCode: null, hasList: false, itemsPending: true }),
    "loading",
  );
  assert.equal(
    listAvailability({ status: "success", errorCode: null, hasList: true, itemsPending: true }),
    "loading",
  );
  assert.equal(
    listAvailability({ status: "success", errorCode: null, hasList: true, itemsPending: false }),
    "ready",
  );
});

test("only answers that cannot change stop the retries", () => {
  assert.equal(isFinalListError("NOT_FOUND"), true);
  assert.equal(isFinalListError("HISTORY_LIMIT_EXCEEDED"), true);
  assert.equal(isFinalListError("NETWORK_ERROR"), false);
  assert.equal(isFinalListError("FORBIDDEN"), false);
  assert.equal(isFinalListError(null), false);
  assert.equal(isFinalListError(undefined), false);
});
