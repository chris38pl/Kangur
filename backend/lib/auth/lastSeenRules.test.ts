import assert from "node:assert/strict";
import test from "node:test";

import {
  isLastSeenFresh,
  LAST_SEEN_INTERVAL_MS,
  platformFromUserAgent,
} from "./lastSeenRules.ts";

test("the app's default User-Agent tells the system", () => {
  assert.equal(
    platformFromUserAgent("Kangur/52 CFNetwork/3826.500.131 Darwin/24.5.0"),
    "ios",
  );
  assert.equal(
    platformFromUserAgent("Kangur%20TEST/7 CFNetwork/1568.300.101 Darwin/24.2.0"),
    "ios",
  );
  assert.equal(platformFromUserAgent("okhttp/4.12.0"), "android");
  assert.equal(
    platformFromUserAgent(
      "Dalvik/2.1.0 (Linux; U; Android 14; Pixel 7 Build/UQ1A.240205.004)",
    ),
    "android",
  );
});

test("a browser is web, also on a phone", () => {
  assert.equal(
    platformFromUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    ),
    "web",
  );
  assert.equal(
    platformFromUserAgent(
      "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    ),
    "web",
  );
});

test("anything else is other, no header is null", () => {
  assert.equal(platformFromUserAgent("curl/8.4.0"), "other");
  assert.equal(platformFromUserAgent("  "), null);
  assert.equal(platformFromUserAgent(null), null);
  assert.equal(platformFromUserAgent(undefined), null);
});

test("written at most every 2 minutes", () => {
  const now = new Date("2026-12-08T10:00:00.000Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  assert.equal(isLastSeenFresh(null, now), false);
  assert.equal(isLastSeenFresh(ago(60_000), now), true);
  assert.equal(isLastSeenFresh(ago(LAST_SEEN_INTERVAL_MS - 1), now), true);
  assert.equal(isLastSeenFresh(ago(LAST_SEEN_INTERVAL_MS), now), false);
  assert.equal(isLastSeenFresh(ago(10 * 60_000), now), false);
});

test("a time ahead of this server's clock writes nothing", () => {
  const now = new Date("2026-12-08T10:00:00.000Z");
  assert.equal(isLastSeenFresh(new Date(now.getTime() + 30_000), now), true);
});
