/**
 * Account screens without a network: no "done" when nothing was sent, and no false error when
 * Clerk did answer.
 *
 * The calls run on the library phones really load (`@clerk/clerk-js/headless`), because the app
 * reads the answer from how that library treats its own objects. An update of
 * `@clerk/clerk-expo` that changes this fails here. Clerk's server and the person are made up.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { noClerkAnswer, requireClerkAnswer } from "@/features/auth/clerk-answer";
import {
  getAuthErrorMessage,
  getClerkErrorMessage,
  isNetworkError,
} from "@/features/auth/clerk-error";
import {
  getSessions,
  revokeOtherSessions,
  revokeSession,
} from "@/features/profile/clerk-sessions";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// What React Native gives the library: a `window`, a `navigator` without `onLine` and no
// `BroadcastChannel` (an open one would also keep this process alive).
Object.assign(globalThis, { window: globalThis });
Object.defineProperty(globalThis, "navigator", {
  value: { product: "ReactNative" },
  configurable: true,
});
Reflect.deleteProperty(globalThis, "BroadcastChannel");
console.warn = () => {}; // the only trace of a lost request in this library

const now = Date.now();
const base64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (seconds: number) => {
  const iat = Math.floor(Date.now() / 1000);
  const claims = { iat, nbf: iat - 10, exp: iat + seconds, sid: "sess_phone", sub: "user_ania" };
  return `${base64({ alg: "RS256", typ: "JWT" })}.${base64(claims)}.c2ln`;
};

const verification = { object: "verification", status: "verified", strategy: "email_code" };
const person = {
  object: "user",
  id: "user_ania",
  first_name: "Ania",
  password_enabled: true,
  primary_email_address_id: "idn_mail",
  email_addresses: [
    { object: "email_address", id: "idn_mail", email_address: "ania@example.com", verification },
  ],
  external_accounts: [
    { object: "external_account", id: "eac_google", provider: "oauth_google", verification },
  ],
  created_at: now,
  updated_at: now,
};
const device = (id: string) => ({
  object: "session",
  id,
  status: "active",
  expire_at: now + 1e9,
  abandon_at: now + 1e9,
  last_active_at: now,
  latest_activity: { object: "session_activity", id: `${id}_activity`, device_type: "Phone" },
});
const signIn = {
  object: "sign_in",
  id: "sia_1",
  status: "needs_first_factor",
  supported_first_factors: [{ strategy: "email_code", email_address_id: "idn_mail" }],
};
const signUp = { object: "sign_up", id: "sua_1", status: "missing_requirements" };
const client = () => ({
  object: "client",
  id: "client_1",
  sign_in: signIn,
  sign_up: signUp,
  last_active_session_id: "sess_phone",
  sessions: [
    {
      ...device("sess_phone"),
      user: person,
      last_active_token: { object: "token", jwt: token(60) },
    },
  ],
  created_at: now,
  updated_at: now,
});

/**
 * Clerk's server. Every answer repeats what the phone already has wherever it can: an answer that
 * brings nothing new is still an answer.
 */
function answerTo(request: string): unknown {
  if (request === "GET /v1/environment") return { auth_config: {}, user_settings: {} };
  if (request === "GET /v1/client") return { response: client(), client: null };
  if (request === "GET /v1/me/sessions/active") {
    return [device("sess_phone"), device("sess_tablet"), device("sess_laptop")];
  }
  const id = /[^/]+$/.exec(request)![0];
  const sessionId = /sessions\/([^/]+)\/revoke$/.exec(request)?.[1];
  const response = sessionId
    ? device(sessionId)
    : request.startsWith("DELETE ")
      ? { object: "deleted", id, deleted: true }
      : request.includes("/sign_ins")
        ? signIn
        : request.includes("/sign_ups")
          ? signUp
          : person;
  return { response, client: client() };
}

let network = true;
let sent: string[] = [];
globalThis.fetch = async (url, init) => {
  const { pathname, searchParams } = new URL(String(url));
  const request = `${searchParams.get("_method") ?? init?.method ?? "GET"} ${pathname}`;
  if (!network) throw new TypeError("Network request failed"); // the words of React Native
  sent.push(request);
  return Response.json(answerTo(request));
};

const { Clerk } = createRequire(createRequire(import.meta.url).resolve("@clerk/clerk-expo"))(
  "@clerk/clerk-js/headless",
);

/** A phone with a signed-in person, started with a network. */
async function phone() {
  network = true;
  const clerk = new Clerk(`pk_test_${Buffer.from("clerk.example.com$").toString("base64")}`);
  await clerk.load({ standardBrowser: false, telemetry: false });
  assert.equal(clerk.user.id, "user_ania");
  sent = [];
  return clerk;
}

const google = (clerk: any) => clerk.user.externalAccounts[0];

/** Everything the account screens send to Clerk, called the way they call it. */
const ACTIONS: Record<string, { run: (clerk: any) => Promise<unknown>; request: string }> = {
  "new password": {
    request: "POST /v1/me/change_password",
    run: ({ user }) =>
      requireClerkAnswer(user, () => user.updatePassword({ newPassword: "kangur-2026" })),
  },
  "disconnecting Google": {
    request: "DELETE /v1/me/external_accounts/eac_google",
    run: (clerk) => requireClerkAnswer(google(clerk), () => google(clerk).destroy()),
  },
  "deleting the account": {
    request: "DELETE /v1/me",
    run: ({ user }) => requireClerkAnswer(user, () => user.delete()),
  },
  "signing one device out": {
    request: "POST /v1/me/sessions/sess_tablet/revoke",
    run: ({ user }) => revokeSession(user, "sess_tablet"),
  },
  "signing in": {
    request: "POST /v1/client/sign_ins",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () => s.create({ identifier: "ania@example.com", password: "x" })),
  },
  "sending a sign-in code": {
    request: "POST /v1/client/sign_ins/sia_1/prepare_first_factor",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () =>
        s.prepareFirstFactor({ strategy: "email_code", emailAddressId: "idn_mail" }),
      ),
  },
  "checking a sign-in code": {
    request: "POST /v1/client/sign_ins/sia_1/attempt_first_factor",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () => s.attemptFirstFactor({ strategy: "email_code", code: "1" })),
  },
  "sending a second code": {
    request: "POST /v1/client/sign_ins/sia_1/prepare_second_factor",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () => s.prepareSecondFactor({ strategy: "email_code" })),
  },
  "checking a second code": {
    request: "POST /v1/client/sign_ins/sia_1/attempt_second_factor",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () => s.attemptSecondFactor({ strategy: "email_code", code: "1" })),
  },
  "a new password after forgetting the old one": {
    request: "POST /v1/client/sign_ins/sia_1/reset_password",
    run: ({ client: { signIn: s } }) =>
      requireClerkAnswer(s, () => s.resetPassword({ password: "kangur-2026" })),
  },
  "a new account": {
    request: "POST /v1/client/sign_ups",
    run: ({ client: { signUp: s } }) =>
      requireClerkAnswer(s, () => s.create({ emailAddress: "ania@example.com" })),
  },
  "sending a sign-up code": {
    request: "POST /v1/client/sign_ups/sua_1/prepare_verification",
    run: ({ client: { signUp: s } }) =>
      requireClerkAnswer(s, () => s.prepareEmailAddressVerification({ strategy: "email_code" })),
  },
  "checking a sign-up code": {
    request: "POST /v1/client/sign_ups/sua_1/attempt_verification",
    run: ({ client: { signUp: s } }) =>
      requireClerkAnswer(s, () => s.attemptEmailAddressVerification({ code: "1" })),
  },
};

describe("account actions on the phone version of Clerk's library", () => {
  for (const [name, { run, request }] of Object.entries(ACTIONS)) {
    it(`${name}: done when Clerk answered`, async () => {
      const clerk = await phone();
      await run(clerk);
      assert.ok(sent.includes(request), `${request} was not sent, only ${sent.join(", ")}`);
    });

    it(`${name}: an error without a network, done on the next try`, async () => {
      const clerk = await phone();
      if (name === "signing one device out") await clerk.user.getSessions(); // the list is open
      network = false;
      await assert.rejects(run(clerk), { code: "network_error" });
      assert.equal(clerk.user.id, "user_ania", "still signed in");
      network = true;
      await run(clerk);
    });
  }

  it("the library itself still says nothing without a network, so the check is needed", async () => {
    const { user } = await phone();
    network = false;
    assert.equal(await user.updatePassword({ newPassword: "kangur-2026" }), user);
  });

  it("passes on what Clerk refused", async () => {
    const refused = { errors: [{ code: "form_password_incorrect" }] };
    await assert.rejects(
      requireClerkAnswer({ emailAddresses: [] }, () => Promise.reject(refused)),
      (error) => error === refused,
    );
  });

  it("a change that did not come from an answer is not an answer", async () => {
    // `getSessions()` keeps its list on the person, an empty one when the request was lost.
    const user = { emailAddresses: [], cachedSessions: null as unknown };
    await assert.rejects(
      requireClerkAnswer(user, async () => {
        user.cachedSessions = [];
      }),
      { code: "network_error" },
    );
  });

  // The queue of offline changes asks for a token before each try. With the library's own switch
  // for lost requests this takes almost 3 minutes.
  it("getToken() without a network answers at once", { timeout: 5_000 }, async () => {
    const { session } = await phone();
    session.clearCache();
    network = false;
    assert.equal(await session.getToken(), null);
  });
});

/** The library waits longer and longer before it repeats a lost request, over half a minute. */
async function withoutWaiting(run: () => Promise<unknown>) {
  const wait = globalThis.setTimeout;
  globalThis.setTimeout = ((done: () => void) => wait(done, 0)) as typeof setTimeout;
  await run().finally(() => {
    globalThis.setTimeout = wait;
  });
}

describe("the list of devices", () => {
  it("comes back on the next try after one without a network", async () => {
    const { user } = await phone();
    network = false;
    await withoutWaiting(() => assert.rejects(getSessions(user), { code: "network_error" }));
    await withoutWaiting(() =>
      assert.rejects(revokeOtherSessions(user, "sess_phone"), { code: "network_error" }),
    );
    network = true;
    assert.deepEqual(await revokeOtherSessions(user, "sess_phone"), { ok: 2, total: 2 });
    assert.equal((await getSessions(user)).length, 3);
  });

  it("is kept by the library itself, an empty one too, so it has to be forgotten", async () => {
    const { user } = await phone();
    network = false;
    await withoutWaiting(() => user.getSessions());
    network = true;
    assert.deepEqual(await user.getSessions(), []);
  });
});

describe("signing the other devices out", () => {
  it("counts both when Clerk answered, and not this phone", async () => {
    const { user } = await phone();
    assert.deepEqual(await revokeOtherSessions(user, "sess_phone"), { ok: 2, total: 2 });
    assert.ok(!sent.some((request) => request.includes("sess_phone/revoke")));
  });

  it("counts none without a network", async () => {
    const { user } = await phone();
    await user.getSessions();
    network = false;
    assert.deepEqual(await revokeOtherSessions(user, "sess_phone"), { ok: 0, total: 2 });
  });

  it("counts only the confirmed one when the network goes away in between", async () => {
    const devices = [
      { id: "sess_phone", latestActivity: {}, revoke: async () => {} },
      {
        id: "sess_tablet",
        latestActivity: {},
        async revoke() {
          this.latestActivity = {};
        },
      },
      { id: "sess_laptop", latestActivity: {}, revoke: async () => {} },
    ];
    const user = { getSessions: async () => devices };
    assert.deepEqual(await revokeOtherSessions(user, "sess_phone"), { ok: 1, total: 2 });
  });

  it("an empty list is a lost request: this phone is always on it", async () => {
    const user = { getSessions: async () => [] };
    await assert.rejects(revokeOtherSessions(user, "sess_phone"), { code: "network_error" });
    await assert.rejects(revokeSession(user, "sess_tablet"));
  });

  it("no other device is not an error", async () => {
    const user = { getSessions: async () => [{ id: "sess_phone", revoke: async () => {} }] };
    assert.deepEqual(await revokeOtherSessions(user, "sess_phone"), { ok: 0, total: 0 });
  });
});

const LOCALES = ["pl", "en", "de", "fr", "es", "it", "cs", "ru", "uk", "be"];

function translator(locale: string) {
  const texts: unknown = JSON.parse(
    readFileSync(path.join(mobile, `lib/i18n/${locale}.json`), "utf8"),
  );
  return (key: string, options?: { defaultValue?: string }) => {
    const text = key
      .split(".")
      .reduce((part, name) => (part as Record<string, unknown> | undefined)?.[name], texts);
    return typeof text === "string" ? text : (options?.defaultValue ?? key);
  };
}

describe("what the screens say without a network", () => {
  it("signing in and up: about the connection, not about the password or the code", () => {
    for (const locale of LOCALES) {
      const t = translator(locale);
      const text = t("auth.errors.NETWORK_ERROR");
      for (const fallback of ["signInFailed", "signUpFailed", "verificationFailed"]) {
        assert.equal(getAuthErrorMessage(noClerkAnswer(), t, `auth.errors.${fallback}`), text);
      }
      assert.ok(text.trim() && !/API|URL|NETWORK/.test(text), `${locale}: ${text}`);
    }
  });

  it("Profile: the line of that screen, in all ten languages", () => {
    for (const locale of LOCALES) {
      const t = translator(locale);
      for (const key of ["profile.changePasswordFailed", "profile.disconnectFailed"]) {
        const text = getClerkErrorMessage(noClerkAnswer(), t, key);
        assert.ok(text !== key && text === t(key), `${locale}: ${key}`);
      }
      for (const key of [
        "privacy.sessions.revokeFailed",
        "privacy.sessions.revokeOthersFailed",
        "privacy.delete.clerkFailed",
      ]) {
        assert.notEqual(t(key), key, `${locale}: ${key}`);
      }
    }
  });

  it("a wrong password is still a wrong password", () => {
    const t = translator("pl");
    const wrong = Object.assign(new Error("Wrong, whatever the network."), {
      errors: [{ code: "form_password_incorrect" }],
    });
    assert.equal(isNetworkError(wrong), false);
    assert.equal(
      getAuthErrorMessage(wrong, t, "auth.errors.signInFailed"),
      t("auth.errors.clerk.form_password_incorrect"),
    );
    assert.equal(
      getAuthErrorMessage(new Error("?"), t, "auth.errors.signInFailed"),
      t("auth.errors.signInFailed"),
    );
  });
});

describe("the screens", () => {
  it("send nothing to Clerk without asking for the answer", () => {
    const call =
      /\b(?:signIn|signUp|user|account)\.(?:create|prepare\w+|attempt\w+|resetPassword|updatePassword|delete|destroy)\(/g;
    for (const file of [
      "auth/sign-in-screen.tsx",
      "auth/sign-up-screen.tsx",
      "auth/forgot-password-screen.tsx",
      "profile/change-password-screen.tsx",
      "profile/login-methods-section.tsx",
      "profile/privacy-screen.tsx",
    ]) {
      const source = readFileSync(path.join(mobile, "features", file), "utf8");
      const calls = [...source.matchAll(call)];
      assert.ok(calls.length > 0, `${file}: no calls found`);
      for (const match of calls) {
        const before = source.slice(0, match.index);
        const asked = before.lastIndexOf("requireClerkAnswer(");
        assert.ok(
          asked >= 0 && !before.slice(asked).includes(";"),
          `${file}: ${match[0]}…) without requireClerkAnswer`,
        );
      }
    }
  });
});
