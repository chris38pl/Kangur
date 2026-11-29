import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  NO_PUSH_ANSWERS,
  PUSH_ASK_COOLDOWN_MS,
  kangurSendsPushes,
  parsePushAnswers,
  pushPermissionLine,
  recordPushDecline,
  serializePushAnswers,
  shouldShowPushPrompt,
  type PushPermission,
} from "./push-ask.ts";

const now = Date.UTC(2026, 10, 29, 12);
const DAY = 24 * 60 * 60 * 1000;

/** iPhone that was never asked. */
const iosNeverAsked: PushPermission = { status: "undetermined", canAskAgain: true };
/** Android 13+ reports a never-asked app (and one that said no once) like this. */
const androidAskable: PushPermission = { status: "denied", canAskAgain: true };
/** Only the system settings can turn notifications on. */
const blocked: PushPermission = { status: "denied", canAskAgain: false };
const granted: PushPermission = { status: "granted", canAskAgain: true };

const base = {
  platformOS: "android",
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
      shouldShowPushPrompt({ ...base, platformOS: "ios", permission: iosNeverAsked }),
      true,
    );
  });

  it("does not ask alone, muted, on the web or before the data is read", () => {
    assert.equal(shouldShowPushPrompt({ ...base, sharedWorkspace: false }), false);
    assert.equal(shouldShowPushPrompt({ ...base, kangurNotificationsOn: false }), false);
    assert.equal(shouldShowPushPrompt({ ...base, platformOS: "web" }), false);
    assert.equal(shouldShowPushPrompt({ ...base, permission: null }), false);
    assert.equal(shouldShowPushPrompt({ ...base, answers: null }), false);
  });

  it("does not ask when notifications are on or only the settings help", () => {
    assert.equal(shouldShowPushPrompt({ ...base, permission: granted }), false);
    assert.equal(shouldShowPushPrompt({ ...base, permission: blocked }), false);
  });

  it("waits 30 days after the first no and never asks after the second", () => {
    const once = recordPushDecline(NO_PUSH_ANSWERS, now);
    assert.deepEqual(once, { declines: 1, lastDeclinedAtMs: now });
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

  it("treats a damaged answer without a date as a recent no", () => {
    assert.equal(
      shouldShowPushPrompt({ ...base, answers: { declines: 1, lastDeclinedAtMs: null } }),
      false,
    );
  });
});

describe("pushPermissionLine", () => {
  const line = {
    platformOS: "android",
    permission: androidAskable,
    kangurNotificationsOn: true,
  };

  it("offers the system dialog while it can still show", () => {
    assert.equal(pushPermissionLine(line), "turn-on");
    assert.equal(
      pushPermissionLine({ ...line, platformOS: "ios", permission: iosNeverAsked }),
      "turn-on",
    );
  });

  it("points to the system settings when the system blocks Kangur", () => {
    assert.equal(pushPermissionLine({ ...line, permission: blocked }), "blocked");
    assert.equal(
      pushPermissionLine({ ...line, platformOS: "ios", permission: blocked }),
      "blocked",
    );
  });

  it("stays hidden when notifications work, Kangur is muted or on the web", () => {
    assert.equal(pushPermissionLine({ ...line, permission: granted }), "none");
    assert.equal(pushPermissionLine({ ...line, kangurNotificationsOn: false }), "none");
    assert.equal(pushPermissionLine({ ...line, platformOS: "web" }), "none");
    assert.equal(pushPermissionLine({ ...line, permission: null }), "none");
  });

  it("ignores the card answers: the line is not a prompt", () => {
    // A person who said "Not now" twice still needs a way to turn them on.
    assert.equal(pushPermissionLine(line), "turn-on");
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
    const answers = { declines: 1, lastDeclinedAtMs: now };
    assert.deepEqual(parsePushAnswers(serializePushAnswers(answers)), answers);
    assert.deepEqual(parsePushAnswers(null), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers("not json"), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers("null"), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers('{"declines":"2"}'), NO_PUSH_ANSWERS);
    assert.deepEqual(parsePushAnswers('{"declines":-3,"lastDeclinedAtMs":5}'), {
      declines: 0,
      lastDeclinedAtMs: 5,
    });
  });
});
