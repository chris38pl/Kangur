import assert from "node:assert/strict";
import test from "node:test";

import { handleRegisterPushDevice } from "./registerPushDevice";

type Row = {
  id: string;
  userId: string;
  expoToken: string;
  platform: string | null;
  appVersion: string | null;
  lastSeenAt: Date;
  disabledAt: Date | null;
};

const TOKEN = "ExponentPushToken[owner-phone-0000000000]";
const LONG_AGO = new Date("2026-11-03T10:00:00.000Z");

/** In-memory stand-in for prisma.pushDevice: findUnique and upsert by the unique token. */
function fakeDb(rows: Row[] = []) {
  const byToken = new Map(rows.map((row) => [row.expoToken, { ...row }]));
  let nextId = 1;
  return {
    byToken,
    pushDevice: {
      async findUnique(args: {
        where: { expoToken: string };
        select?: Record<string, boolean>;
      }) {
        const row = byToken.get(args.where.expoToken);
        if (!row) return null;
        if (!args.select) return { ...row };
        return Object.fromEntries(
          Object.keys(args.select).map((key) => [key, row[key as keyof Row]]),
        );
      },
      async upsert(args: {
        where: { expoToken: string };
        create: Omit<Row, "id">;
        update: Partial<Row>;
      }) {
        const row = byToken.get(args.where.expoToken);
        if (row) {
          Object.assign(row, args.update);
          return row;
        }
        const created = { id: `device-${nextId++}`, ...args.create };
        byToken.set(args.where.expoToken, created);
        return created;
      },
    },
  };
}

function post(body: unknown): Request {
  return new Request("https://api.test/api/v1/me/push-devices", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function signedInAs(userId: string, db: ReturnType<typeof fakeDb>) {
  return {
    requireUser: async () => ({ user: { id: userId } }),
    assertRateLimit: () => {},
    db: db as never,
  };
}

test("a token saved for another account moves to the account signed in now", async (t) => {
  // 28 XI 2026: the owner's old Android token belonged to a stray test account.
  const db = fakeDb([
    {
      id: "device-old",
      userId: "stray-test-user",
      expoToken: TOKEN,
      platform: "android",
      appVersion: "1.0.5",
      lastSeenAt: LONG_AGO,
      disabledAt: null,
    },
  ]);
  const info = t.mock.method(console, "info", () => {});

  const res = await handleRegisterPushDevice(
    post({ expoToken: TOKEN, platform: "android", appVersion: "1.0.9" }),
    signedInAs("owner", db),
  );

  assert.equal(res.status, 204);
  const row = db.byToken.get(TOKEN)!;
  assert.equal(row.userId, "owner");
  assert.equal(row.id, "device-old");
  assert.equal(row.appVersion, "1.0.9");
  assert.equal(row.disabledAt, null);
  assert.ok(row.lastSeenAt > LONG_AGO);

  assert.equal(info.mock.callCount(), 1);
  const logged = info.mock.calls[0]!.arguments;
  assert.deepEqual(logged, [
    "[notifications]",
    "PushDeviceMoved",
    { deviceId: "device-old", fromUserId: "stray-test-user", toUserId: "owner" },
  ]);
  assert.doesNotMatch(JSON.stringify(logged), /ExponentPushToken|owner-phone/);
});

test("a new token is saved for the account signed in", async (t) => {
  const db = fakeDb();
  const info = t.mock.method(console, "info", () => {});

  const res = await handleRegisterPushDevice(
    post({ expoToken: TOKEN, platform: "ios", appVersion: "1.0.9" }),
    signedInAs("owner", db),
  );

  assert.equal(res.status, 204);
  const row = db.byToken.get(TOKEN)!;
  assert.equal(row.userId, "owner");
  assert.equal(row.platform, "ios");
  assert.equal(info.mock.callCount(), 0);
});

test("the same account again refreshes the device and turns it back on", async (t) => {
  const db = fakeDb([
    {
      id: "device-1",
      userId: "owner",
      expoToken: TOKEN,
      platform: "android",
      appVersion: "1.0.8",
      lastSeenAt: LONG_AGO,
      disabledAt: LONG_AGO,
    },
  ]);
  const info = t.mock.method(console, "info", () => {});

  const res = await handleRegisterPushDevice(
    post({ expoToken: TOKEN, platform: "android", appVersion: "1.0.9" }),
    signedInAs("owner", db),
  );

  assert.equal(res.status, 204);
  const row = db.byToken.get(TOKEN)!;
  assert.equal(row.userId, "owner");
  assert.equal(row.appVersion, "1.0.9");
  assert.equal(row.disabledAt, null);
  assert.equal(info.mock.callCount(), 0);
});

test("a body without a token still gets 400", async () => {
  const db = fakeDb();
  const res = await handleRegisterPushDevice(
    post({ platform: "android" }),
    signedInAs("owner", db),
  );

  assert.equal(res.status, 400);
  const body = (await res.json()) as { code: string };
  assert.equal(body.code, "VALIDATION_ERROR");
  assert.equal(db.byToken.size, 0);
});
