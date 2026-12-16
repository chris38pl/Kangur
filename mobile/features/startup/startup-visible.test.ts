/**
 * The app must not stay invisible after the start (an empty screen seen on 15 XII 2026).
 *
 * Reanimated before 4.5.3 hands the last value of a finished animation to React 1 to 2 seconds
 * later and forgets it when the app was busy or left in that moment. A screen that had faded in
 * from opacity 0 then went back to 0 and stayed empty until a restart.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("Reanimated keeps the last value of an animation (4.5.3 or newer)", () => {
  const { dependencies } = JSON.parse(
    readFileSync(path.join(mobile, "package.json"), "utf8"),
  );
  const version: string = dependencies["react-native-reanimated"];
  const [major, minor, patch] = version.replace(/^[~^]/, "").split(".").map(Number);
  assert.ok(
    major * 1e6 + minor * 1e3 + patch >= 4_005_003,
    `react-native-reanimated ${version} is too old. "expo install --fix" for SDK 57 asks for 4.5.1, which still has the bug.`,
  );
});

test("the start only covers the app, no animation hides it", () => {
  const source = readFileSync(
    path.join(mobile, "features/startup/AppStartupController.tsx"),
    "utf8",
  );
  assert.doesNotMatch(source, /from "react-native-reanimated"|\bopacity:/);
});
