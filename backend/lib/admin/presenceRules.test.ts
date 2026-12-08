import assert from "node:assert/strict";
import test from "node:test";

import {
  accountTagLabel,
  avatarTone,
  deviceLabel,
  initials,
  lastSeenLabel,
  nowLabel,
  personName,
  splitDevices,
} from "@/lib/admin/presenceRules";

test("person name: Kangur name with the letter, else the e-mail, never Apple's relay", () => {
  assert.equal(
    personName({ displayName: "Marta", lastNameInitial: "Z", email: "m@example.com" }),
    "Marta Z.",
  );
  assert.equal(
    personName({ displayName: null, lastNameInitial: null, email: "ola.w@example.com" }),
    "Ola",
  );
  assert.equal(
    personName({ displayName: null, lastNameInitial: null, email: "x7@example.com" }),
    "x7@example.com",
  );
  assert.equal(
    personName({
      displayName: null,
      lastNameInitial: null,
      email: "abc123@privaterelay.appleid.com",
    }),
    "Bez imienia (Apple)",
  );
});

test("account tag labels", () => {
  assert.equal(accountTagLabel("own"), "Moje");
  assert.equal(accountTagLabel("test"), "Test");
  assert.equal(accountTagLabel("store_review"), "Recenzja");
  assert.equal(accountTagLabel("regular"), null);
});

const NOW = new Date("2026-12-08T07:12:00Z"); // 8:12 in Warsaw
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

test("now: fresher than the 2-minute write is 'teraz'", () => {
  assert.equal(nowLabel(ago(0.5), NOW), "teraz");
  assert.equal(nowLabel(ago(2), NOW), "2 min temu");
  assert.equal(nowLabel(ago(4.9), NOW), "4 min temu");
  assert.equal(nowLabel(new Date(NOW.getTime() + 5000), NOW), "teraz");
});

test("last seen: minutes, today, yesterday, a date, another year", () => {
  assert.equal(lastSeenLabel(null, NOW), "nie wiadomo");
  assert.equal(lastSeenLabel(ago(1), NOW), "teraz");
  assert.equal(lastSeenLabel(ago(12), NOW), "12 min temu");
  assert.equal(lastSeenLabel(ago(80), NOW), "dziś 6:52");
  assert.equal(lastSeenLabel(new Date("2026-12-07T22:10:00Z"), NOW), "wczoraj 23:10");
  assert.equal(lastSeenLabel(new Date("2026-12-07T23:30:00Z"), NOW), "dziś 0:30");
  assert.equal(lastSeenLabel(new Date("2026-12-03T10:00:00Z"), NOW), "3 XII");
  assert.equal(lastSeenLabel(new Date("2025-12-03T10:00:00Z"), NOW), "3 XII 2025");
});

test("device label", () => {
  assert.equal(deviceLabel("ios", "1.0.10"), "iPhone, 1.0.10");
  assert.equal(deviceLabel("android", null), "Android");
  assert.equal(deviceLabel(null, "1.0.9"), "1.0.9");
  assert.equal(deviceLabel(null, null), "");
});

test("initials and a stable avatar colour", () => {
  assert.equal(initials("Marta Zielińska"), "MZ");
  assert.equal(initials("ola"), "O");
  assert.equal(initials("kasia.nowak@example.com"), "KN");
  assert.equal(initials("Łucja"), "Ł");
  assert.equal(initials("123"), "?");
  assert.equal(avatarTone("user_1"), avatarTone("user_1"));
  assert.ok([0, 1, 2, 3].includes(avatarTone("anything")));
});

test("devices: platforms, the configured latest version, newer test builds", () => {
  const split = splitDevices(
    [
      { platform: "ios", version: "1.0.10" },
      { platform: "ios", version: "1.0.11" },
      { platform: "android", version: "1.0.9" },
      { platform: "web", version: null },
      { platform: null, version: "garbage" },
    ],
    "1.0.10",
  );
  assert.deepEqual(split, {
    people: 5,
    ios: 2,
    android: 1,
    otherPlatform: 2,
    latestVersion: "1.0.10",
    latestIncludesNewer: true,
    onLatest: 2,
    older: 1,
    unknownVersion: 2,
  });
});

test("devices: without a configured version the newest seen is the latest", () => {
  const split = splitDevices(
    [
      { platform: "android", version: "1.0.9" },
      { platform: "android", version: "1.0.10" },
    ],
    null,
  );
  assert.equal(split.latestVersion, "1.0.10");
  assert.equal(split.onLatest, 1);
  assert.equal(split.older, 1);
  assert.equal(split.latestIncludesNewer, false);
  assert.equal(splitDevices([], null).latestVersion, null);
});
