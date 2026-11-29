import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  NO_PUSH_ANSWERS,
  PUSH_ASK_COOLDOWN_MS,
  canShowSystemDialog,
  kangurSendsPushes,
  parsePushAnswers,
  pushPermissionLine,
  recordPushDecline,
  recordSystemAsk,
  serializePushAnswers,
  shouldShowPushPrompt,
  type PushDevice,
  type PushPermission,
} from "./push-ask.ts";

const now = Date.UTC(2026, 10, 29, 12);
const DAY = 24 * 60 * 60 * 1000;

const android14: PushDevice = { platformOS: "android", androidApiLevel: 34 };
const android12: PushDevice = { platformOS: "android", androidApiLevel: 31 };
const iphone: PushDevice = { platformOS: "ios", androidApiLevel: null };
const web: PushDevice = { platformOS: "web", androidApiLevel: null };

/** iPhone that was never asked. */
const iosNeverAsked: PushPermission = { status: "undetermined", canAskAgain: true };
/** Android 13+ reports a never-asked app (and one that said no once) like this. */
const androidAskable: PushPermission = { status: "denied", canAskAgain: true };
/**
 * The library's "only the settings help". On Android 13+ also after a dialog
 * closed without an answer.
 */
const noRationale: PushPermission = { status: "denied", canAskAgain: false };
const granted: PushPermission = { status: "granted", canAskAgain: true };

const asked = (systemAsks: number) => ({ ...NO_PUSH_ANSWERS, systemAsks });

const base = {
  device: android14,
  permission: androidAskable,
  sharedWorkspace: true,
  kangurNotificationsOn: true,
  answers: NO_PUSH_ANSWERS,
  nowMs: now,
};

const prefsOn = {
  silentMode: false,
  workspaceInvitations: true,
  shoppingStarted: true,
  shoppingFinished: true,
  shoppingListCreated: true,
  shoppingListDeleted: true,
};

describe("shouldShowPushPrompt", () => {
  it("asks in a shared space while the system dialog can still show", () => {
    assert.equal(shouldShowPushPrompt(base), true);
    assert.equal(
      shouldShowPushPrompt({ ...base, device: iphone, permission: iosNeverAsked }),
      true,
    );
  });

  it("does not ask alone, muted, on the web or before the data is read", () => {
    assert.equal(shouldShowPushPrompt({ ...base, sharedWorkspace: false }), false);
    assert.equal(shouldShowPushPrompt({ ...base, kangurNotificationsOn: false }), false);
    assert.equal(shouldShowPushPrompt({ ...base, device: web }), false);
    assert.equal(shouldShowPushPrompt({ ...base, permission: null }), false);
    assert.equal(shouldShowPushPrompt({ ...base, answers: null }), false);
  });

  it("does not ask when notifications are on or only the settings help", () => {
    assert.equal(shouldShowPushPrompt({ ...base, permission: granted }), false);
    assert.equal(
      shouldShowPushPrompt({ ...base, device: iphone, permission: noRationale }),
      false,
    );
    assert.equal(
      shouldShowPushPrompt({ ...base, device: android12, permission: noRationale }),
      false,
    );
  });

  it("waits 30 days after the first no and never asks after the second", () => {
    const once = recordPushDecline(NO_PUSH_ANSWERS, now);
    assert.deepEqual(once, { declines: 1, lastDeclinedAtMs: now, systemAsks: 0 });
    assert.equal(shouldShowPushPrompt({ ...base, answers: once }), false);
    assert.equal(
      shouldShowPushPrompt({ ...base, answers: once, nowMs: now + 29 * DAY }),
      false,
    );
    assert.equal(
      shouldShowPushPrompt({ ...base, answers: once, nowMs: now + PUSH_ASK_COOLDOWN_MS }),
      true,
    );

    const twice = recordPushDecline(once, now + PUSH_ASK_COOLDOWN_MS);
    assert.equal(twice.declines, 2);
    assert.equal(
      shouldShowPushPrompt({ ...base, answers: twice, nowMs: now + 400 * DAY }),
      false,
    );
  });

  it("comes back after 30 days when the Android dialog was closed without an answer", () => {
    // "Włącz", then a tap outside the dialog: the library says canAskAgain false.
    const closed = recordPushDecline(recordSystemAsk(NO_PUSH_ANSWERS), now);
    assert.equal(
      shouldShowPushPrompt({
        ...base,
        permission: noRationale,
        answers: closed,
        nowMs: now + PUSH_ASK_COOLDOWN_MS,
      }),
      true,
    );
  });

  it("treats a damaged answer without a date as a recent no", () => {
    assert.equal(
      shouldShowPushPrompt({
        ...base,
        answers: { declines: 1, lastDeclinedAtMs: null, systemAsks: 0 },
      }),
      false,
    );
  });
});

describe("canShowSystemDialog", () => {
  it("trusts the library on iPhone and on Android 12 and lower", () => {
    assert.equal(canShowSystemDialog(iosNeverAsked, iphone, NO_PUSH_ANSWERS), true);
    assert.equal(canShowSystemDialog(noRationale, iphone, NO_PUSH_ANSWERS), false);
    // Android 12 and lower have no dialog: notifications are on unless switched off.
    assert.equal(canShowSystemDialog(noRationale, android12, NO_PUSH_ANSWERS), false);
  });

  it("on Android 13+ counts its own dialogs: two answers end it", () => {
    assert.equal(canShowSystemDialog(androidAskable, android14, asked(3)), true);
    assert.equal(canShowSystemDialog(noRationale, android14, asked(1)), true);
    assert.equal(canShowSystemDialog(noRationale, android14, asked(2)), false);
    assert.equal(canShowSystemDialog(granted, android14, NO_PUSH_ANSWERS), false);
  });
});

describe("pushPermissionLine", () => {
  const line = {
    device: android14,
    permission: androidAskable,
    kangurNotificationsOn: true,
    answers: NO_PUSH_ANSWERS,
  };

  it("offers the system dialog while it can still show", () => {
    assert.equal(pushPermissionLine(line), "turn-on");
    assert.equal(
      pushPermissionLine({ ...line, device: iphone, permission: iosNeverAsked }),
      "turn-on",
    );
    // Android 13+ dialog closed once without an answer.
    assert.equal(
      pushPermissionLine({ ...line, permission: noRationale, answers: asked(1) }),
      "turn-on",
    );
  });

  it("points to the system settings when the system blocks Kangur", () => {
    assert.equal(
      pushPermissionLine({ ...line, permission: noRationale, answers: asked(2) }),
      "blocked",
    );
    assert.equal(
      pushPermissionLine({ ...line, device: iphone, permission: noRationale }),
      "blocked",
    );
    assert.equal(
      pushPermissionLine({ ...line, device: android12, permission: noRationale }),
      "blocked",
    );
  });

  it("stays hidden when notifications work, Kangur is muted, on the web or before the data is read", () => {
    assert.equal(pushPermissionLine({ ...line, permission: granted }), "none");
    assert.equal(pushPermissionLine({ ...line, kangurNotificationsOn: false }), "none");
    assert.equal(pushPermissionLine({ ...line, device: web }), "none");
    assert.equal(pushPermissionLine({ ...line, permission: null }), "none");
    assert.equal(pushPermissionLine({ ...line, answers: null }), "none");
  });

  it("ignores the card answers: the line is not a prompt", () => {
    // A person who said "Not now" twice still needs a way to turn them on.
    const twice = { ...NO_PUSH_ANSWERS, declines: 2, lastDeclinedAtMs: now };
    assert.equal(pushPermissionLine({ ...line, answers: twice }), "turn-on");
  });
});

describe("kangurSendsPushes", () => {
  it("is on unless Kangur is muted or every push type is off", () => {
    assert.equal(kangurSendsPushes(prefsOn), true);
    assert.equal(kangurSendsPushes({ ...prefsOn, silentMode: true }), false);
    assert.equal(
      kangurSendsPushes({
        ...prefsOn,
        workspaceInvitations: false,
        shoppingStarted: false,
        shoppingFinished: false,
        shoppingListCreated: false,
        shoppingListDeleted: false,
      }),
      false,
    );
    assert.equal(
      kangurSendsPushes({
        ...prefsOn,
        workspaceInvitations: false,
        shoppingStarted: false,
        shoppingListCreated: false,
        shoppingListDeleted: false,
      }),
      true,
    );
    assert.equal(kangurSendsPushes(undefined), false);
    assert.equal(kangurSendsPushes(null), false);
  });
});

describe("stored answers", () => {
  it("round-trips and reads damaged values as no answers", () => {
    const answers = { declines: 1, lastDeclinedAtMs: now, systemAsks: 2 };
    assert.deepEqual(parsePushAnswers(serializePushAnswers(answers)), answers);
    assert.deepEqual(parsePushAnswers(null), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers("not json"), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers("null"), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers('{"declines":"2"}'), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers('{"declines":-3,"lastDeclinedAtMs":5}'), {
      declines: 0,
      lastDeclinedAtMs: 5,
      systemAsks: 0,
    });
  });

  it("counts system dialogs without touching the card answers", () => {
    const once = recordPushDecline(NO_PUSH_ANSWERS, now);
    assert.deepEqual(recordSystemAsk(once), { ...once, systemAsks: 1 });
  });
});
