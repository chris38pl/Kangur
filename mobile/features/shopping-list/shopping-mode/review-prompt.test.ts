/**
 * The store review sheet after finished shopping, in both kinds of build:
 * with the native module (store apps) and without it (an older Kangur DEV).
 *
 * Run from mobile/: pnpm test:review-prompt
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, describe, it, mock } from "node:test";

/** The build under test, and what the app did in it. */
const build = {
  nativeModules: {} as Record<string, object>,
  packageLoads: 0,
  sheets: 0,
};
Object.assign(globalThis, { reviewPromptBuild: build });

const moduleUrl = (code: string) =>
  `data:text/javascript,${encodeURIComponent(code)}`;

const STUBS = new Map([
  [
    "expo",
    moduleUrl(`export const requireOptionalNativeModule = (name) =>
      globalThis.reviewPromptBuild.nativeModules[name] ?? null;`),
  ],
  [
    "expo-store-review",
    moduleUrl(`const build = globalThis.reviewPromptBuild;
      build.packageLoads += 1;
      export const isAvailableAsync = async () => true;
      export const requestReview = async () => { build.sheets += 1; };`),
  ],
  ["@/lib/analytics", moduleUrl("export const Analytics = { track() {} };")],
]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = STUBS.get(specifier);
    return url
      ? { url, shortCircuit: true }
      : nextResolve(specifier, context);
  },
});

const { recordFinishedTripAndMaybeAskForReview } = await import(
  "./review-prompt.ts"
);

describe("recordFinishedTripAndMaybeAskForReview", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
  afterEach(() => mock.timers.reset());

  it("never loads the package in a build without the native module", async () => {
    // Metro reports a package that throws while loading as a fatal error,
    // even inside try/catch, so loading it at all is already too much.
    build.nativeModules = {};
    for (let trip = 0; trip < 3; trip += 1) {
      await recordFinishedTripAndMaybeAskForReview(5);
    }
    assert.equal(build.packageLoads, 0);
  });

  it("asks once in a build that has it, after the app lands on Home", async () => {
    build.nativeModules = { ExpoStoreReview: {} };
    await recordFinishedTripAndMaybeAskForReview(5);
    assert.equal(build.sheets, 0);
    mock.timers.tick(1200);
    assert.equal(build.sheets, 1);

    await recordFinishedTripAndMaybeAskForReview(5);
    mock.timers.tick(1200);
    assert.equal(build.sheets, 1);
  });

  it("looks for the module under the name the package uses", () => {
    // A renamed module after an Expo upgrade would quietly end the prompts.
    const source = readFileSync(
      new URL(
        "../../../node_modules/expo-store-review/build/ExpoStoreReview.native.js",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(source, /requireNativeModule\('ExpoStoreReview'\)/);
  });
});
