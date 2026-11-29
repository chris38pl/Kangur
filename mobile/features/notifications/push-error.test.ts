import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  REPEATED_NETWORK_FAILURES,
  createPushFailureGate,
  describePushFailure,
  scrubPushText,
  type PushFailure,
} from "./push-error.ts";

const FCM_TOKEN =
  "dQw4w9WgXcQ:APA91bHun4MxP5egoKMwt2KZFBaFUH-1RYqx2Ws3p3o5l8T2l7L4qCzE1lEo8rZJmL1_sXy9cJ3vF5kQ";
const APNS_TOKEN =
  "7f3c9a1b2e4d5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8";

describe("scrubPushText", () => {
  it("removes push tokens, device ids and e-mails", () => {
    const text = scrubPushText(
      `"ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" is not registered; ` +
        `ExpoPushToken[abc] device ${FCM_TOKEN} apns ${APNS_TOKEN} ` +
        `install 3F2504E0-4F89-11D3-9A0C-0305E82C3301 for anna.kowalska+dom@example.com`,
    );
    assert.doesNotMatch(text, /xxxxxxxx|abc\]|APA91b|7f3c9a1b|3F2504E0|anna|example\.com/);
    assert.match(text, /"\[push token\]" is not registered/);
    assert.match(text, /\[e-mail\]/);
  });

  it("keeps error codes and readable words", () => {
    const text =
      "ERR_NOTIFICATIONS_NO_EXPERIENCE_ID java.util.concurrent.ExecutionException: FIS_AUTH_ERROR";
    assert.equal(scrubPushText(text), text);
  });
});

describe("describePushFailure", () => {
  it("names the Firebase reason when the token fetch fails on Android", () => {
    const error = Object.assign(
      new Error(
        "Fetching the token failed: java.util.concurrent.ExecutionException: java.io.IOException: FIS_AUTH_ERROR",
      ),
      { code: "E_REGISTRATION_FAILED" },
    );
    const failure = describePushFailure("push_token", error);
    assert.equal(failure.stage, "push_token");
    assert.equal(failure.code, "E_REGISTRATION_FAILED");
    assert.equal(failure.reason, "FIS_AUTH_ERROR");
    assert.equal(failure.status, null);
    assert.equal(failure.transient, false);
  });

  it("keeps the HTTP status and API code of the server step", () => {
    const error = Object.assign(new Error("Invalid push device."), {
      name: "ApiClientError",
      code: "VALIDATION_ERROR",
      status: 400,
    });
    const failure = describePushFailure("server", error);
    assert.equal(failure.code, "VALIDATION_ERROR");
    assert.equal(failure.status, 400);
    assert.equal(failure.reason, null);
    assert.equal(failure.message, "Invalid push device.");
  });

  it("marks network trouble as transient", () => {
    const offline = Object.assign(new Error("Network request failed."), {
      code: "NETWORK_ERROR",
    });
    assert.equal(describePushFailure("server", offline).transient, true);
    const expoOffline = Object.assign(
      new Error("Error encountered while fetching Expo token: TypeError: Network request failed."),
      { code: "ERR_NOTIFICATIONS_NETWORK_ERROR" },
    );
    assert.equal(describePushFailure("push_token", expoOffline).transient, true);
    // Clerk refreshing the session token without a connection: a bare TypeError.
    const bare = new TypeError("Network request failed");
    assert.equal(describePushFailure("server", bare).transient, true);
  });

  it("reports a missing API address although its code is NETWORK_ERROR", () => {
    const noApi = Object.assign(new Error("EXPO_PUBLIC_API_URL is not set"), {
      code: "NETWORK_ERROR",
    });
    assert.equal(describePushFailure("server", noApi).transient, false);
  });

  it("never passes a token from an Expo server answer", () => {
    const error = Object.assign(
      new Error(
        `Error encountered while fetching Expo token, expected an OK response, received: 400 (body: "{\\"deviceToken\\":\\"${FCM_TOKEN}\\"}").`,
      ),
      { code: "ERR_NOTIFICATIONS_SERVER_ERROR" },
    );
    const failure = describePushFailure("push_token", error);
    assert.doesNotMatch(JSON.stringify(failure), /APA91b/);
    assert.equal(failure.code, "ERR_NOTIFICATIONS_SERVER_ERROR");
  });

  it("copes with values that are not errors and long messages", () => {
    assert.deepEqual(describePushFailure("channel", undefined), {
      stage: "channel",
      code: "unknown",
      reason: null,
      status: null,
      message: "no message",
      transient: false,
    });
    assert.equal(describePushFailure("permission", "boom").message, "boom");
    const long = describePushFailure("server", new Error("word ".repeat(200)));
    assert.equal(long.message.length, 300);
    assert.equal(long.code, "Error");
  });
});

describe("createPushFailureGate", () => {
  const failure = (overrides: Partial<PushFailure> = {}): PushFailure => ({
    stage: "push_token",
    code: "E_REGISTRATION_FAILED",
    reason: "FIS_AUTH_ERROR",
    status: null,
    message: "Fetching the token failed",
    transient: false,
    ...overrides,
  });

  it("reports each kind of failure once per run", () => {
    const gate = createPushFailureGate();
    assert.equal(gate(failure()), "event");
    assert.equal(gate(failure()), "skip");
    assert.equal(gate(failure({ reason: "SERVICE_NOT_AVAILABLE" })), "event");
    assert.equal(gate(failure({ stage: "server", code: "UNKNOWN", status: 500 })), "event");
  });

  it("keeps no network quiet until it repeats in the same run", () => {
    const gate = createPushFailureGate();
    const offline = failure({ stage: "server", code: "NETWORK_ERROR", reason: null, transient: true });
    for (let i = 1; i < REPEATED_NETWORK_FAILURES; i += 1) {
      assert.equal(gate(offline), "breadcrumb");
    }
    assert.equal(gate(offline), "event");
    assert.equal(gate(offline), "breadcrumb");
  });
});
