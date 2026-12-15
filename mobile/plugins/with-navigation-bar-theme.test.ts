import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const MOBILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { addNavigationBarTheme } = createRequire(import.meta.url)(
  "./with-navigation-bar-theme.js",
) as { addNavigationBarTheme: (source: string) => string };

/**
 * MainActivity.kt from the template that `expo prebuild` unpacks for the installed SDK.
 * The native project is only generated on EAS, so a new template would break the build there.
 */
function templateMainActivity(): string {
  const tar = gunzipSync(readFileSync(path.join(MOBILE, "node_modules/expo/template.tgz")));
  for (let at = 0; at + 512 <= tar.length; ) {
    const name = tar.toString("utf8", at, at + 100).split("\0")[0];
    const size = parseInt(tar.toString("utf8", at + 124, at + 136), 8) || 0;
    if (name.endsWith("/MainActivity.kt")) return tar.toString("utf8", at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error("expo/template.tgz has no MainActivity.kt");
}

describe("the strip with the system buttons follows the app's theme (Android)", () => {
  const before = templateMainActivity();
  const after = addNavigationBarTheme(before);

  it("adds one method at the end of MainActivity and keeps the rest", () => {
    assert.match(
      after,
      /class MainActivity[\s\S]*\n {2}override fun onConfigurationChanged\(newConfig: Configuration\) \{[\s\S]*\n {2}\}\n\}\s*$/,
    );
    assert.equal(after.match(/fun onConfigurationChanged\(/g)?.length, 1);
    for (const line of before.split("\n")) assert.ok(after.includes(line), line);
  });

  it("imports what the method uses, each thing once", () => {
    for (const name of [
      "android.content.res.Configuration",
      "android.graphics.Color",
      "android.os.Build",
      "android.view.View",
      "android.view.WindowInsetsController",
    ]) {
      const lines = after.split("\n").filter((line) => line === `import ${name}`);
      assert.equal(lines.length, 1, name);
    }
  });

  it("changes nothing the second time", () => {
    assert.equal(addNavigationBarTheme(after), after);
  });

  it("stops the build instead of guessing", () => {
    assert.throws(
      () => addNavigationBarTheme("package a;\npublic class MainActivityJava {}\n"),
      /not the Kotlin MainActivity/,
    );
    assert.throws(
      () =>
        addNavigationBarTheme(
          before.replace(/\}\s*$/, "  override fun onConfigurationChanged(c: Configuration) {}\n}\n"),
        ),
      /already has onConfigurationChanged/,
    );
  });

  it("is switched on in app.config.ts", () => {
    const config = readFileSync(path.join(MOBILE, "app.config.ts"), "utf8");
    assert.match(config, /"\.\/plugins\/with-navigation-bar-theme"/);
  });
});
