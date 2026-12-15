#!/usr/bin/env node
/**
 * Builds the dark-theme copies of the brand drawings (assets/brand/dark/<name>.webp)
 * from the light ones in assets/brand. No new art and no image API: the figure stays
 * as it is, only the light ground behind it changes.
 *
 *   cd mobile && PLAYWRIGHT_PATH=<path to a playwright package> node scripts/build-dark-brand-assets.mjs [names]
 *
 * Owner, 14 XII 2026: the circles behind the drawings take "the background's tone, a
 * little lighter" (colors.dark.backdrop, #26313C), and a drawing on a white rectangle
 * must not show its edge on the dark screen. Steps:
 * 1. a white rectangle around the drawing becomes transparent;
 * 2. home-hero's grey floor shadow becomes a dark, see-through shadow;
 * 3. the light ground reached from the outside (circle, blob, white outline) is found
 *    by a flood fill and recoloured to the backdrop, keeping a trace of its shading;
 * 4. edges: the rim of the old white rectangle and the light seam between the figure
 *    and the old ground are blended into the new colours, so nothing light is left.
 *
 * Needs Playwright with Chromium: the browser canvas reads and writes the pixels and
 * encodes WebP. The app does not depend on it; give a copy in PLAYWRIGHT_PATH.
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mobileRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRAND = path.join(mobileRoot, "assets/brand");
const OUT = path.join(BRAND, "dark");

/** colors.dark.backdrop (#26313C) in design-system/tokens.ts. */
const BACKDROP = [38, 49, 60];

/**
 * match: "cool" takes every light, cool pixel as ground (circle, white outline, light
 *   shadow); "mint" only the circle's own mint, so a light green meadow stays.
 * white: the drawing sits on a white rectangle.
 * whiteMin: how light "white" is (default 239); whiteHoles: also clear white patches of
 *   at least this many pixels inside the drawing (gaps between a leg and a cart).
 * keepWhite: pure white inside the drawing stays (the heart badge).
 * seeThrough: alpha of a see-through circle, made solid. shadowFrom: where the floor
 *   shadow starts, as a share of the height; shadowRimFrom: a few rows higher, where only
 *   the shadow's see-through upper edge counts (the opaque glow around the figure stays).
 */
const JOBS = [
  ...[
    "category-complete",
    "delete-list",
    "error",
    "invite-welcome",
    "list-created",
    "no-credits",
    "premium-active",
    "premium-upgrade",
    "shopping-finished",
    "shopping-started",
    "silent-mode",
    "app-update",
    "kangur-icon",
  ].map((name) => ({ name, match: "cool" })),
  { name: "notifications-empty", match: "mint" },
  { name: "home-hero", match: "cool", seeThrough: 174, shadowFrom: 0.93, shadowRimFrom: 0.92 },
  { name: "create-list-mascot", match: "cool", white: true },
  { name: "kangur-hero", match: "cool", white: true, whiteMin: 228, whiteHoles: 400 },
  { name: "leave-shopping", match: "cool", white: true, keepWhite: true },
];

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  return require(process.env.PLAYWRIGHT_PATH || "playwright");
}

/** Runs in the page: one drawing in, one WebP data URL out. */
async function darken({ url, job, backdrop }) {
  const im = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const w = im.naturalWidth;
  const h = im.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(im, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const orig = new Uint8ClampedArray(d);
  const T = backdrop;
  const N4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const lum = (a, i) => (a[i] + a[i + 1] + a[i + 2]) / 3;
  const removed = new Uint8Array(w * h); // old white rectangle, now transparent
  const shadow = new Uint8Array(w * h); // floor shadow, now dark
  const fill = new Uint8Array(w * h); // old light ground, now the backdrop
  const LREF = 233; // lightness of the usual mint circle

  // 1. White rectangle: flood from the border through near-white, make it transparent.
  if (job.white) {
    const whiteMin = job.whiteMin ?? 239;
    const isWhite = (i) => {
      const mn = Math.min(d[i], d[i + 1], d[i + 2]);
      return d[i + 3] > 200 && mn >= whiteMin && Math.max(d[i], d[i + 1], d[i + 2]) - mn <= 16;
    };
    const stack = [];
    for (let x = 0; x < w; x++) stack.push(x, 0, x, h - 1);
    for (let y = 0; y < h; y++) stack.push(0, y, w - 1, y);
    while (stack.length) {
      const y = stack.pop();
      const x = stack.pop();
      if (!inside(x, y)) continue;
      const k = y * w + x;
      if (removed[k]) continue;
      const i = k * 4;
      if (!isWhite(i)) continue;
      removed[k] = 1;
      d[i + 3] = 0;
      for (const [dx, dy] of N4) stack.push(x + dx, y + dy);
    }
    if (job.whiteHoles) {
      const seen = new Uint8Array(w * h);
      for (let start = 0; start < w * h; start++) {
        if (seen[start] || removed[start] || !isWhite(start * 4)) continue;
        const patch = [start];
        seen[start] = 1;
        for (let p = 0; p < patch.length; p++) {
          const x = patch[p] % w;
          const y = (patch[p] - x) / w;
          for (const [dx, dy] of N4) {
            if (!inside(x + dx, y + dy)) continue;
            const k = (y + dy) * w + x + dx;
            if (seen[k] || removed[k] || !isWhite(k * 4)) continue;
            seen[k] = 1;
            patch.push(k);
          }
        }
        if (patch.length < job.whiteHoles) continue;
        for (const k of patch) {
          removed[k] = 1;
          d[k * 4 + 3] = 0;
        }
      }
    }
  }

  // 2. Floor shadow: grey below the figure becomes black, as dense as it was dark. The
  //    shadow is a cool grey with a hint of green; a tinted pixel counts only when it is
  //    darker than the light mint circle, and warm light pixels (the paper bag) stay.
  if (job.shadowFrom) {
    const body = Math.floor(h * job.shadowFrom);
    for (let y = Math.floor(h * (job.shadowRimFrom ?? job.shadowFrom)); y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        const i = k * 4;
        if (d[i + 3] < 8 || (y < body && d[i + 3] >= 250)) continue;
        const mx = Math.max(d[i], d[i + 1], d[i + 2]);
        const mn = Math.min(d[i], d[i + 1], d[i + 2]);
        if (mx - mn > 24 || mn < 60 || d[i + 2] < d[i] - 4) continue;
        if (mx - mn > 10 && lum(d, i) > 215) continue;
        shadow[k] = 1;
        d[i + 3] = Math.round((255 - lum(d, i)) * 0.85 * (d[i + 3] / 255));
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
      }
    }
  }

  // 3. Ground: light pixels reached from the transparent outside.
  const MINT = [223, 244, 240];
  const groundLike = (i) => {
    if (d[i + 3] < 8) return false;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const mn = Math.min(r, g, b);
    if (job.keepWhite && mn >= 246) return false;
    if (job.match === "mint") {
      const s = (r + g + b) / (MINT[0] + MINT[1] + MINT[2]);
      if (s < 0.8 || s > 1.04) return false;
      return Math.hypot(r / s - MINT[0], g / s - MINT[1], b / s - MINT[2]) <= 10;
    }
    return mn > 168 && g >= r - 6 && b >= r - 14;
  };
  const transparentAt = (x, y) => !inside(x, y) || d[(y * w + x) * 4 + 3] < 8;
  const stack = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (shadow[k] || !groundLike(k * 4)) continue;
      if (N4.some(([dx, dy]) => transparentAt(x + dx, y + dy))) stack.push(x, y);
    }
  }
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (!inside(x, y)) continue;
    const k = y * w + x;
    if (fill[k] || shadow[k] || !groundLike(k * 4)) continue;
    fill[k] = 1;
    for (const [dx, dy] of N4) stack.push(x + dx, y + dy);
  }

  // Specks of light ground left around a cut-out figure: clear them, not recolour them.
  if (job.white) {
    const seen = new Uint8Array(w * h);
    for (let start = 0; start < w * h; start++) {
      if (seen[start] || !fill[start]) continue;
      const patch = [start];
      seen[start] = 1;
      for (let p = 0; p < patch.length; p++) {
        const x = patch[p] % w;
        const y = (patch[p] - x) / w;
        for (const [dx, dy] of N8) {
          if (!inside(x + dx, y + dy)) continue;
          const k = (y + dy) * w + x + dx;
          if (seen[k] || !fill[k]) continue;
          seen[k] = 1;
          patch.push(k);
        }
      }
      if (patch.length >= 80) continue;
      for (const k of patch) {
        fill[k] = 0;
        removed[k] = 1;
        d[k * 4 + 3] = 0;
      }
    }
  }

  // Recolour: the backdrop, a touch lighter where the old ground was darker.
  for (let k = 0; k < w * h; k++) {
    if (!fill[k]) continue;
    const i = k * 4;
    const t = Math.max(-0.3, Math.min(1, (LREF - lum(d, i)) / 60)) * 14;
    d[i] = T[0] + t;
    d[i + 1] = T[1] + t;
    d[i + 2] = T[2] + t;
    if (job.seeThrough) d[i + 3] = Math.min(255, Math.round((d[i + 3] * 255) / job.seeThrough));
  }

  // Shadow edge: the figure's outline where it met the old light floor gives up the white
  // it was blended with (colour to alpha), so no light line stays under the bag or hem.
  if (job.shadowFrom) {
    for (let pass = 0; pass < 2; pass++) {
      const copy = new Uint8ClampedArray(d);
      const ring = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const k = y * w + x;
          if (fill[k] || shadow[k]) continue;
          const i = k * 4;
          if (copy[i + 3] < 8) continue;
          if (!N4.some(([dx, dy]) => shadow[(y + dy) * w + x + dx])) continue;
          const mn = Math.min(copy[i], copy[i + 1], copy[i + 2]);
          if (mn < (pass === 0 ? 150 : 190)) continue;
          const a = Math.max(255 - copy[i], 255 - copy[i + 1], 255 - copy[i + 2]) / 255;
          ring.push(k);
          if (a <= 0.02) {
            d[i + 3] = 0;
            continue;
          }
          for (let c = 0; c < 3; c++) d[i + c] = Math.round((copy[i + c] - (1 - a) * 255) / a);
          d[i + 3] = Math.round(copy[i + 3] * a);
        }
      }
      for (const k of ring) shadow[k] = 1;
    }
  }

  // 4a. White rectangle edges: removed white next to the new ground becomes its soft rim;
  //     the figure's outer ring gives up the white it was blended with (colour to alpha).
  if (job.white) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (!removed[k]) continue;
        if (!N8.some(([dx, dy]) => inside(x + dx, y + dy) && fill[(y + dy) * w + x + dx])) continue;
        const i = k * 4;
        const a = Math.max(0, Math.min(1, (255 - lum(orig, i)) / (255 - LREF)));
        d[i] = T[0];
        d[i + 1] = T[1];
        d[i + 2] = T[2];
        d[i + 3] = Math.round(a * 255);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const copy = new Uint8ClampedArray(d);
      const ring = [];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const k = y * w + x;
          if (fill[k] || removed[k] || shadow[k]) continue;
          const i = k * 4;
          if (copy[i + 3] < 8) continue;
          if (!N4.some(([dx, dy]) => inside(x + dx, y + dy) && removed[(y + dy) * w + x + dx])) continue;
          const mn = Math.min(copy[i], copy[i + 1], copy[i + 2]);
          if ((pass === 1 && mn < 200) || (job.keepWhite && mn >= 246)) continue;
          const a = Math.max(255 - copy[i], 255 - copy[i + 1], 255 - copy[i + 2]) / 255;
          ring.push(k);
          if (a <= 0.02) {
            d[i + 3] = 0;
            continue;
          }
          for (let c = 0; c < 3; c++) d[i + c] = Math.round((copy[i + c] - (1 - a) * 255) / a);
          d[i + 3] = Math.round(copy[i + 3] * a);
        }
      }
      for (const k of ring) removed[k] = 1;
    }
  }

  // 4b. Seam: light anti-aliased pixels between the figure and the new ground take the
  //     backdrop in place of the old light ground, in proportion to how light they are.
  for (let pass = 0; pass < 2; pass++) {
    const copy = new Uint8ClampedArray(d);
    const ring = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const k = y * w + x;
        if (fill[k] || removed[k] || shadow[k]) continue;
        const i = k * 4;
        if (copy[i + 3] < 8) continue;
        const mn = Math.min(copy[i], copy[i + 1], copy[i + 2]);
        if (mn < 150 || (job.keepWhite && mn >= 246)) continue;
        if (!N4.some(([dx, dy]) => fill[(y + dy) * w + x + dx])) continue;
        const t = Math.min(1, (mn - 150) / 90) * 0.85;
        for (let c = 0; c < 3; c++) d[i + c] = copy[i + c] * (1 - t) + T[c] * t;
        if (job.seeThrough && copy[i + 3] < 255) {
          d[i + 3] = Math.min(255, Math.round(copy[i + 3] * (1 + t * (255 / job.seeThrough - 1))));
        }
        ring.push(k);
      }
    }
    for (const k of ring) fill[k] = 1;
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/webp", 0.9);
}

async function main() {
  const { chromium } = loadPlaywright();
  mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent("<html><body></body></html>");
  for (const job of JOBS) {
    if (only.length && !only.includes(job.name)) continue;
    const src = readFileSync(path.join(BRAND, `${job.name}.webp`));
    const url = `data:image/webp;base64,${src.toString("base64")}`;
    const dataUrl = await page.evaluate(darken, { url, job, backdrop: BACKDROP });
    const out = Buffer.from(dataUrl.split(",")[1], "base64");
    writeFileSync(path.join(OUT, `${job.name}.webp`), out);
    console.log(`${job.name}.webp`, src.length, "->", out.length);
  }
  await browser.close();
}

await main();
