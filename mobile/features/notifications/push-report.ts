import { Platform } from "react-native";

import { addSentryBreadcrumb, captureException } from "@/lib/sentry/init";

import { createPushFailureGate, type PushFailure } from "./push-error";

const gate = createPushFailureGate();

/**
 * Sends a failed push registration to Sentry, always (no production
 * sampling), once per app run and kind (createPushFailureGate). The event
 * carries the step, the error code and a scrubbed message: no push token,
 * device id or e-mail. No network is a breadcrumb until it happens a third
 * time in a run; the next return to the app tries again anyway.
 */
export function reportPushFailure(failure: PushFailure): void {
  if (__DEV__) {
    console.warn("[notifications]", "PushRegisterFailed", failure);
  }
  const action = gate(failure);
  if (action === "skip") return;
  if (action === "breadcrumb") {
    addSentryBreadcrumb(
      "push.register_offline",
      { stage: failure.stage, code: failure.code },
      "info",
    );
    return;
  }

  const reason = failure.reason ?? "none";
  const error = new Error(`${failure.stage}: ${failure.message}`);
  error.name = "PushRegistrationFailed";
  captureException(error, {
    domain: "notifications",
    severity: "warning",
    alwaysReport: true,
    tags: {
      push_stage: failure.stage,
      push_code: failure.code,
      push_reason: reason,
      push_offline: failure.transient ? "repeated" : "no",
      push_os: Platform.OS,
    },
    fingerprint: [
      "push-registration",
      failure.stage,
      failure.code,
      reason,
      failure.transient ? "offline" : "error",
    ],
    extra: { status: failure.status },
  });
}
