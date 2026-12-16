import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { appearanceCallsForTest } from "../scripts/node-test-stubs/react-native.mjs";

import { brand, colors } from "@/design-system/tokens";
import {
  CATEGORY_BADGE_COLORS,
  CATEGORY_BADGE_COLORS_DARK,
} from "@/features/shopping-item/category-badge-colors";
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCE_STORAGE_KEY,
  getThemePreference,
  isThemePreference,
  loadThemePreference,
  setThemePreference,
  subscribeThemePreference,
} from "@/features/theme/theme-preference";

const MOBILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** WCAG relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("light theme keeps its colours", () => {
  it("uses the same mint, white button text and mint circles as before", () => {
    assert.equal(colors.light.primary, brand.primary);
    assert.equal(colors.light.onPrimary, "#FFFFFF");
    assert.equal(colors.light.backdrop, brand.accent);
  });
});

describe("dark theme is readable", () => {
  it("has dark ink on the mint buttons, 4.5:1 or more", () => {
    assert.ok(contrast(colors.dark.onPrimary, colors.dark.primary) >= 4.5);
  });

  it("has readable text on the background, cards and circles", () => {
    for (const ground of [colors.dark.bg, colors.dark.surface, colors.dark.backdrop]) {
      assert.ok(contrast(colors.dark.text, ground) >= 4.5, `text on ${ground}`);
      assert.ok(contrast(colors.dark.textBody, ground) >= 4.5, `body text on ${ground}`);
      assert.ok(contrast(colors.dark.primary, ground) >= 3, `mint icon on ${ground}`);
    }
  });

  it("gives every aisle a dark badge that reads at 4.5:1 or more", () => {
    assert.deepEqual(
      Object.keys(CATEGORY_BADGE_COLORS_DARK).sort(),
      Object.keys(CATEGORY_BADGE_COLORS).sort(),
    );
    for (const [aisle, badge] of Object.entries(CATEGORY_BADGE_COLORS_DARK)) {
      assert.ok(contrast(badge.text, badge.background) >= 4.5, aisle);
    }
  });
});

describe("theme choice in Profil", () => {
  it("starts light, then takes the stored choice", async () => {
    assert.equal(DEFAULT_THEME_PREFERENCE, "light");
    assert.equal(getThemePreference(), "light");
    await AsyncStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, "dark");
    await loadThemePreference();
    assert.equal(getThemePreference(), "dark");
  });

  it("tells the screens, saves the choice and hands system bars to the phone", async () => {
    let heard = 0;
    const stop = subscribeThemePreference(() => {
      heard += 1;
    });
    setThemePreference("system");
    stop();
    assert.equal(heard, 1);
    assert.equal(getThemePreference(), "system");
    assert.equal(appearanceCallsForTest.at(-1), "unspecified");
    await new Promise((done) => setTimeout(done, 0));
    assert.equal(await AsyncStorage.getItem(THEME_PREFERENCE_STORAGE_KEY), "system");
  });

  it("accepts only the three choices", () => {
    for (const value of ["light", "dark", "system"]) assert.ok(isThemePreference(value));
    for (const value of ["auto", "", null, undefined, 1]) assert.ok(!isThemePreference(value));
  });
});

/** A WebP without an alpha channel brings its own ground: a square behind the drawing. */
function seeThrough(file: string): boolean {
  const bytes = readFileSync(path.join(MOBILE, file));
  return bytes.toString("latin1", 12, 16) === "VP8X" && (bytes[20] & 0x10) !== 0;
}

describe("drawings on their ground", () => {
  it("shows no square behind a drawing, in either theme", () => {
    const source = readFileSync(path.join(MOBILE, "design-system/brand-assets.ts"), "utf8");
    const files = [...source.matchAll(/require\("@\/(assets\/brand\/[^"]+)"\)/g)].map((m) => m[1]);
    // Three light drawings have white corners: they stand on white in the light theme only.
    const onWhite = ["kangur-hero", "leave-shopping", "create-list-mascot"].map((n) => `assets/brand/${n}.webp`);
    assert.deepEqual(
      files.filter((file) => !file.endsWith(".webp") || !seeThrough(file)).sort(),
      onWhite.sort(),
    );
  });
});

describe("dark drawings", () => {
  it("has a file for every drawing with a dark twin", () => {
    const source = readFileSync(path.join(MOBILE, "design-system/brand-assets.ts"), "utf8");
    const files = [...source.matchAll(/require\("@\/(assets\/brand\/dark\/[^"]+)"\)/g)].map(
      (m) => m[1],
    );
    assert.equal(files.length, 21);
    for (const file of files) assert.ok(existsSync(path.join(MOBILE, file)), file);
  });

  it("reaches every screen: one that skips useBrandAssets() takes no drawing with a dark twin", () => {
    const source = readFileSync(path.join(MOBILE, "design-system/brand-assets.ts"), "utf8");
    const twins = new Set(
      [...source.matchAll(/(\w+): require\("@\/assets\/brand\/dark\//g)].map((m) => m[1]),
    );
    const wrong: string[] = [];
    for (const dir of ["app", "components", "features"]) {
      for (const name of readdirSync(path.join(MOBILE, dir), { recursive: true }) as string[]) {
        if (!name.endsWith(".tsx")) continue;
        const code = readFileSync(path.join(MOBILE, dir, name), "utf8");
        if (!/import \{[^}]*\bbrandAssets\b[^}]*\} from "@\/design-system\/brand-assets"/.test(code)) continue;
        for (const [, key] of code.matchAll(/\bbrandAssets\.(\w+)/g)) {
          if (twins.has(key)) wrong.push(`${dir}/${name}: ${key}`);
        }
      }
    }
    assert.deepEqual(wrong, []);
  });
});
