import { Platform } from "react-native";

import { addSentryBreadcrumb, captureException } from "@/lib/sentry/init";

import type { PushFailure } from "./push-error";

const reported = new Set<string>();

/**
 * Sends a failed push registration to Sentry, once per app run and kind,
 * always (no production sampling). The event carries the step, the error code
 * and a scrubbed message: no push token, device id or e-mail. No network is
 * only a breadcrumb, because the next return to the app tries again.
 */
export function reportPushFailure(failure: PushFailure): void {
  if (__DEV__) {
    console.warn("[notifications]", "PushRegisterFailed", failure);
  }
  if (failure.transient) {
    addSentryBreadcrumb(
      "push.register_offline",
      { stage: failure.stage, code: failure.code },
      "info",
    );
    return;
  }

  const reason = failure.reason ?? "none";
  const key = [failure.stage, failure.code, reason, failure.status ?? ""].join("|");
  if (reported.has(key)) return;
  reported.add(key);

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
      push_os: Platform.OS,
    },
    fingerprint: ["push-registration", failure.stage, failure.code, reason],
    extra: { status: failure.status },
  });
}
