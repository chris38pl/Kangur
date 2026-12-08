import assert from "node:assert/strict";
import test from "node:test";

import {
  QUICK_CLOSE_MS,
  browserErrorNumber,
  describeOAuthNoSession,
  shouldShowOAuthFailure,
} from "./oauth-outcome.ts";

test("no window while Clerk is loading", () => {
  assert.deepEqual(describeOAuthNoSession({}), { reason: "not_ready" });
  assert.deepEqual(describeOAuthNoSession(null), { reason: "not_ready" });
});

test("iOS window closed with an error: the number, in any language", () => {
  assert.deepEqual(
    describeOAuthNoSession({
      authSessionResult: {
        type: "cancel",
        error:
          "The operation couldn’t be completed. (com.apple.AuthenticationServices.WebAuthenticationSession error 3.)",
      },
    }),
    { reason: "browser_cancel", browserError: "3" },
  );
  assert.equal(
    browserErrorNumber(
      "Nie można ukończyć operacji. (com.apple.AuthenticationServices.WebAuthenticationSession błąd 1).",
    ),
    "1",
  );
  assert.equal(browserErrorNumber("Something else"), "other");
  assert.equal(browserErrorNumber(null), undefined);
  assert.equal(browserErrorNumber(""), undefined);
});

test("Android window gone without an answer", () => {
  assert.deepEqual(describeOAuthNoSession({ authSessionResult: { type: "dismiss" } }), {
    reason: "browser_dismiss",
  });
  assert.deepEqual(describeOAuthNoSession({ authSessionResult: { type: "Weird Type" } }), {
    reason: "browser_unknown",
  });
});

test("window answered, sign-in unfinished: Clerk's statuses", () => {
  assert.deepEqual(
    describeOAuthNoSession({
      authSessionResult: { type: "success" },
      signIn: { status: "needs_identifier", firstFactorVerification: { status: "failed" } },
    }),
    { reason: "sign_in_needs_identifier", verification: "failed" },
  );
});

test("new account unfinished: the missing fields, nothing else", () => {
  assert.deepEqual(
    describeOAuthNoSession({
      authSessionResult: { type: "success" },
      signIn: { status: "needs_identifier", firstFactorVerification: { status: "transferable" } },
      signUp: {
        status: "missing_requirements",
        missingFields: ["first_name", "legal_accepted", "jan@example.com"],
      },
    }),
    { reason: "sign_up_missing_requirements", missing: "first_name,legal_accepted" },
  );
});

test("message: always for a window that never showed, not after the person closed it", () => {
  const cancel = { reason: "browser_cancel", browserError: "1" };
  assert.equal(shouldShowOAuthFailure(cancel, 400), true);
  assert.equal(shouldShowOAuthFailure(cancel, QUICK_CLOSE_MS + 1), false);
  assert.equal(shouldShowOAuthFailure({ reason: "browser_dismiss" }, 20_000), false);
  assert.equal(shouldShowOAuthFailure({ reason: "not_ready" }, 5), true);
  assert.equal(
    shouldShowOAuthFailure({ reason: "sign_up_missing_requirements" }, 30_000),
    true,
  );
});
