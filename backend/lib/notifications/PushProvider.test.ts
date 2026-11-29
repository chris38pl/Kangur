import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  ExpoPushProvider,
  describeExpoRequestFailure,
  pushTicketProblems,
  pushTokenRef,
  scrubPushLogText,
} from "./PushProvider";

const IOS = "ExponentPushToken[ios-phone-aaaaaaaaaaaaaaaa]";
const ANDROID = "ExponentPushToken[android-phone-bbbbbbbbbbbb]";
const OLD = "ExponentPushToken[removed-app-cccccccccccc]";
const TOKEN_TEXT = /ExponentPushToken|ios-phone|android-phone|removed-app/;

const message = {
  title: "Kasia zaczęła zakupy",
  body: "Lista: Sobota",
  data: {
    notificationId: "notif-1",
    payloadType: "SHOPPING",
    payloadSchemaVersion: 1,
    payload: {},
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("scrubPushLogText drops tokens, device ids and e-mails but keeps codes", () => {
  const text = scrubPushLogText(
    `"${OLD}" is not a registered push notification recipient; ` +
      "fcm dQw4w9WgXcQ:APA91bHun4MxP5egoKMwt2KZFBaFUH-1RYqx2Ws3p3o5l8T2l7 " +
      "PUSH_TOO_MANY_EXPERIENCE_IDS for anna@example.com",
  );
  assert.doesNotMatch(text, /removed-app|APA91b|anna@/);
  assert.match(text, /"\[push token\]" is not a registered push notification recipient/);
  assert.match(text, /PUSH_TOO_MANY_EXPERIENCE_IDS/);
});

test("pushTokenRef is a short hash that matches the device row", () => {
  const ref = pushTokenRef(IOS);
  assert.equal(ref.length, 12);
  assert.equal(ref, createHash("sha256").update(IOS).digest("hex").slice(0, 12));
  assert.notEqual(ref, pushTokenRef(ANDROID));
});

test("pushTicketProblems lists every error ticket, not only DeviceNotRegistered", () => {
  const problems = pushTicketProblems(
    [
      { status: "ok", id: "ticket-1" },
      {
        status: "error",
        message: `"${OLD}" is not a registered push notification recipient`,
        details: { error: "DeviceNotRegistered" },
      },
      {
        status: "error",
        message: "Unable to retrieve the FCM server key for the recipient's app.",
        details: { error: "InvalidCredentials" },
      },
      { status: "error", message: "Something went wrong" },
    ],
    [IOS, OLD, ANDROID, IOS],
  );

  assert.deepEqual(
    problems.map((p) => [p.error, p.tokenRef]),
    [
      ["DeviceNotRegistered", pushTokenRef(OLD)],
      ["InvalidCredentials", pushTokenRef(ANDROID)],
      ["Unknown", pushTokenRef(IOS)],
    ],
  );
  assert.doesNotMatch(JSON.stringify(problems), TOKEN_TEXT);
});

test("describeExpoRequestFailure keeps the code and drops the token list", () => {
  const failure = describeExpoRequestFailure(
    JSON.stringify({
      errors: [
        {
          code: "PUSH_TOO_MANY_EXPERIENCE_IDS",
          message: "All push notification messages in the same request must be for the same project.",
          details: { "@kangur/app": [IOS], "@other/app": [ANDROID] },
        },
      ],
    }),
  );
  assert.deepEqual(failure, [
    {
      code: "PUSH_TOO_MANY_EXPERIENCE_IDS",
      message: "All push notification messages in the same request must be for the same project.",
    },
  ]);
  assert.doesNotMatch(
    JSON.stringify(describeExpoRequestFailure(`bad gateway for ${IOS}`)),
    TOKEN_TEXT,
  );
});

test("send logs each failed ticket without the token and turns off removed apps", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({
      data: [
        { status: "ok", id: "ticket-1" },
        {
          status: "error",
          message: `"${OLD}" is not a registered push notification recipient`,
          details: { error: "DeviceNotRegistered" },
        },
        {
          status: "error",
          message: "Unable to retrieve the FCM server key for the recipient's app.",
          details: { error: "InvalidCredentials" },
        },
      ],
    }),
  );
  const errors = t.mock.method(console, "error", () => {});
  const warnings = t.mock.method(console, "warn", () => {});

  const result = await new ExpoPushProvider().send({
    ...message,
    tokens: [IOS, OLD, ANDROID],
  });

  assert.deepEqual(result.notRegisteredTokens, [OLD]);
  assert.equal(warnings.mock.callCount(), 1);
  assert.equal(errors.mock.callCount(), 1);
  assert.deepEqual(warnings.mock.calls[0]!.arguments.slice(0, 2), [
    "[push]",
    "ExpoTicketError",
  ]);
  assert.deepEqual(errors.mock.calls[0]!.arguments, [
    "[push]",
    "ExpoTicketError",
    {
      error: "InvalidCredentials",
      message: "Unable to retrieve the FCM server key for the recipient's app.",
      tokenRef: pushTokenRef(ANDROID),
      notificationId: "notif-1",
    },
  ]);
  const logged = JSON.stringify([
    ...warnings.mock.calls.map((call) => call.arguments),
    ...errors.mock.calls.map((call) => call.arguments),
  ]);
  assert.doesNotMatch(logged, TOKEN_TEXT);
});

test("send logs a rejected request without the tokens Expo lists", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse(
      {
        errors: [
          {
            code: "VALIDATION_ERROR",
            message: `"to" must be a valid push token: ${IOS}`,
            details: { tokens: [IOS, ANDROID] },
          },
        ],
      },
      400,
    ),
  );
  const errors = t.mock.method(console, "error", () => {});

  const result = await new ExpoPushProvider().send({
    ...message,
    tokens: [IOS, ANDROID],
  });

  assert.deepEqual(result.notRegisteredTokens, []);
  assert.equal(errors.mock.callCount(), 1);
  const [scope, event, details] = errors.mock.calls[0]!.arguments as [
    string,
    string,
    { status: number; tokens: number; errors: { code: string }[] },
  ];
  assert.equal(scope, "[push]");
  assert.equal(event, "ExpoPushFailed");
  assert.equal(details.status, 400);
  assert.equal(details.tokens, 2);
  assert.equal(details.errors[0]!.code, "VALIDATION_ERROR");
  assert.doesNotMatch(JSON.stringify(details), TOKEN_TEXT);
});

test("send logs a short count mismatch when Expo returns fewer tickets", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({ data: [{ status: "ok", id: "ticket-1" }] }),
  );
  const errors = t.mock.method(console, "error", () => {});

  await new ExpoPushProvider().send({ ...message, tokens: [IOS, ANDROID] });

  assert.equal(errors.mock.callCount(), 1);
  assert.deepEqual(errors.mock.calls[0]!.arguments, [
    "[push]",
    "ExpoTicketCountMismatch",
    { notificationId: "notif-1", sent: 2, tickets: 1 },
  ]);
});
