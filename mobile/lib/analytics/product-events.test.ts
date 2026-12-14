import assert from "node:assert/strict";
import test from "node:test";

import {
  aiImportTarget,
  appOpenedProps,
  clerkErrorCode,
  createOncePerRun,
  listCreatedPath,
  pushOpenedKind,
  shoppingFinishedProps,
  signUpFailedProps,
} from "./product-events.ts";

test("app_opened: the first start on a new phone", () => {
  assert.deepEqual(
    appOpenedProps({
      coldStart: true,
      previousVersion: null,
      currentVersion: "1.0.9",
      usedBefore: false,
    }),
    { cold_start: true, first_open: true },
  );
});

test("app_opened: an update from 1.0.8 is not a first start", () => {
  // 1.0.8 saved no version, but it saved the active workspace.
  assert.deepEqual(
    appOpenedProps({
      coldStart: true,
      previousVersion: null,
      currentVersion: "1.0.9",
      usedBefore: true,
    }),
    { cold_start: true, first_open: false },
  );
  assert.deepEqual(
    appOpenedProps({
      coldStart: true,
      previousVersion: "1.0.9",
      currentVersion: "1.0.10",
      usedBefore: true,
    }),
    { cold_start: true, first_open: false, updated_from: "1.0.9" },
  );
});

test("app_opened: an ordinary start and a return from the background", () => {
  assert.deepEqual(
    appOpenedProps({
      coldStart: true,
      previousVersion: "1.0.9",
      currentVersion: "1.0.9",
      usedBefore: true,
    }),
    { cold_start: true, first_open: false },
  );
  assert.deepEqual(
    appOpenedProps({
      coldStart: false,
      previousVersion: null,
      currentVersion: "1.0.9",
      usedBefore: false,
    }),
    { cold_start: false, first_open: false },
  );
});

test("sign_up_failed: Clerk's code, else the app's reason, else unknown", () => {
  assert.deepEqual(
    signUpFailedProps({
      method: "email",
      screen: "sign_up",
      step: "create",
      error: { errors: [{ code: "form_identifier_exists", message: "jan@example.com is taken" }] },
    }),
    { method: "email", screen: "sign_up", step: "create", code: "form_identifier_exists" },
  );
  assert.equal(
    signUpFailedProps({
      method: "google",
      screen: "sign_in",
      step: "oauth",
      code: "oauth_no_session",
    }).code,
    "oauth_no_session",
  );
  assert.deepEqual(
    signUpFailedProps({
      method: "apple",
      screen: "sign_in",
      step: "oauth",
      code: "oauth_no_session",
      noSession: { reason: "browser_cancel", browserError: "3" },
      elapsedMs: 412.6,
    }),
    {
      method: "apple",
      screen: "sign_in",
      step: "oauth",
      code: "oauth_no_session",
      reason: "browser_cancel",
      browser_error: "3",
      elapsed_ms: 413,
    },
  );
  assert.equal(clerkErrorCode(new Error("Network request failed")), "unknown");
  assert.equal(clerkErrorCode(null), "unknown");
});

test("sign_up_failed: a code that is not a code (an address, a sentence) is unknown", () => {
  assert.equal(clerkErrorCode({ code: "jan@example.com" }), "unknown");
  assert.equal(clerkErrorCode({ code: "something went wrong" }), "unknown");
});

test("list_created path for each way of the create sheet", () => {
  assert.equal(listCreatedPath("empty"), "empty");
  assert.equal(listCreatedPath("photo", "camera"), "camera");
  assert.equal(listCreatedPath("photo", "library"), "gallery");
  assert.equal(listCreatedPath("photo"), "gallery");
  assert.equal(listCreatedPath("screenshot", "library"), "gallery");
  assert.equal(listCreatedPath("clipboard"), "clipboard");
  assert.equal(listCreatedPath("describe"), "text");
  assert.equal(listCreatedPath("fromRecipe"), "recipe");
  // "From history" makes its list after the review (use-suggest-from-history.ts).
  assert.equal(listCreatedPath("fromHistory"), null);
  assert.equal(listCreatedPath("voice"), null);
});

test("ai_import target: new list or one with products", () => {
  assert.equal(aiImportTarget({ provisional: true, itemCount: 0 }), "new");
  assert.equal(aiImportTarget({ provisional: true, itemCount: undefined }), "new");
  assert.equal(aiImportTarget({ provisional: false, itemCount: 0 }), "new");
  assert.equal(aiImportTarget({ provisional: false, itemCount: 4 }), "existing");
  assert.equal(aiImportTarget({ provisional: false, itemCount: undefined }), "existing");
});

test("shopping_finished counts what was bought and what was missing", () => {
  assert.deepEqual(
    shoppingFinishedProps({
      workspaceId: "ws_1",
      listId: "list_1",
      itemCount: 10,
      durationSec: 600,
      unavailableCount: 2,
      boughtCount: 7,
    }),
    {
      workspace_id: "ws_1",
      list_id: "list_1",
      item_count: 10,
      checked_count: 7,
      unavailable_count: 2,
      duration_sec: 600,
    },
  );
  assert.equal(
    shoppingFinishedProps({
      workspaceId: "ws_1",
      listId: "list_1",
      itemCount: 5,
      durationSec: 60,
      unavailableCount: 1,
    }).checked_count,
    4,
  );
});

test("shopping_finished says how the trip ended (1.0.11)", () => {
  const props = shoppingFinishedProps({
    workspaceId: "ws_1",
    listId: "list_1",
    itemCount: 11,
    durationSec: 1_560,
    unavailableCount: 4,
    boughtCount: 7,
    trigger: "manual_open",
    openCount: 3,
  });
  assert.equal(props.finish_trigger, "manual_open");
  assert.equal(props.open_count, 3);
  // Older callers send neither field.
  const old = shoppingFinishedProps({
    workspaceId: "ws_1",
    listId: "list_1",
    itemCount: 5,
    durationSec: 60,
    unavailableCount: 0,
  });
  assert.equal("finish_trigger" in old, false);
  assert.equal("open_count" in old, false);
});

test("push_opened kind from the push data, without its text", () => {
  assert.equal(pushOpenedKind({ payloadType: "INVITE", payload: { invitationId: "i" } }), "invitation");
  assert.equal(pushOpenedKind({ payloadType: "SHOPPING", payload: { screen: "shop" } }), "shopping_started");
  assert.equal(pushOpenedKind({ payloadType: "SHOPPING", payload: { screen: "finish" } }), "shopping_finished");
  assert.equal(pushOpenedKind({ payloadType: "LIST", payload: { listId: "l" } }), "list_created");
  assert.equal(pushOpenedKind({ payloadType: "WORKSPACE", payload: { listId: "l" } }), "list_deleted");
  assert.equal(pushOpenedKind({ payloadType: "WORKSPACE", payload: {} }), "member_joined");
  assert.equal(pushOpenedKind({}), "other");
  assert.equal(pushOpenedKind({ payloadType: "NEW_KIND" }), "other");
});

test("push_registered once per app run and outcome", () => {
  const once = createOncePerRun();
  assert.equal(once("ok"), true);
  assert.equal(once("ok"), false);
  assert.equal(once("push_token:E_REGISTRATION_FAILED"), true);
  assert.equal(once("push_token:E_REGISTRATION_FAILED"), false);
  assert.equal(once("server:NETWORK_ERROR"), true);
});
