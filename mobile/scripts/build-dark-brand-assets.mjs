#!/usr/bin/env node
/**
 * Builds the dark-theme copies of the brand drawings (assets/brand/dark/<name>.webp)
 * from the light ones in assets/brand. No new art and no image API: the figure stays
 * as it is, only the light ground behind it changes.
 *
 *   cd mobile && PLAYWRIGHT_PATH=<path to a playwright package> node scripts/build-dark-brand-assets.mjs [names]
 *
 * Owner, 14 XII 2026: the circles behind the drawings take "the background's tone, a
 * little lighter" (colors.dark.backdrop, #26313C), and a drawing must not show where it
 * was cut out. Steps for a drawing with a light ground:
 * 1. ground: light pixels reached from the edge of the picture, plus the enclosed bits of
 *    it (under an arm, between the legs). The figure is never entered, also where the old
 *    cut-out left see-through pixels in it (the snout of home-hero);
 * 2. edges: every pixel by the ground is split into figure and old light ground, so the
 *    light rim goes away and the edge stays soft;
 * 3. new ground: the circle is drawn again, floor shadows become dark, pale decorations
 *    (leaves, sparks, motion lines) become a dim teal;
 * 4. the figure goes on top.
 * list-empty (pale greys) and ai-unavailable (black square) have their own way.
 * ai-unavailable is the one drawing made on black, so its light copy is built here too
 * (assets/brand/ai-unavailable.webp): the mint circle of the others, see-through corners.
 *
 * Needs Playwright with Chromium: the browser canvas reads and writes the pixels and
 * encodes WebP. The app does not depend on it; give a copy in PLAYWRIGHT_PATH.
 * Look at every result on #12181F and #1E2731, from close up, before you commit it.
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mobileRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRAND = path.join(mobileRoot, "assets/brand");
const OUT = process.env.OUT_DIR || path.join(BRAND, "dark");
const LIGHT_OUT = process.env.OUT_DIR ? path.join(process.env.OUT_DIR, "light") : BRAND;

/** colors.dark.backdrop (#26313C) in design-system/tokens.ts, and the teal of decorations. */
const COLORS = { backdrop: [38, 49, 60], raised: [52, 66, 79], teal: [72, 152, 140] };
/** The circle of the light drawings. */
const LIGHT_BACKDROP = [223, 245, 241];

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** The phone in app-update: its screen has the shade of the circle. */
const PHONE = [
  [566, 263], [578, 251], [600, 244], [780, 223], [810, 223], [834, 235], [845, 256], [845, 285],
  [791, 790], [784, 830], [770, 848], [745, 859], [560, 849], [506, 837], [499, 815], [501, 790], [558, 300],
];
/** The common template: a mint circle with a radius of 380.5 px. */
const circle = (cx = 447.8, cy = 446.5, r = 380.5) => ({ circle: [cx, cy, r] });
/** ai-unavailable is drawn on black: black is the ground and the circle is new. */
const ON_BLACK = {
  name: "ai-unavailable",
  file: "ai-unavailable.png",
  ...circle(512, 506, 462),
  black: 30,
  // the seams between the laptop, the sleeve and the jumper stay dark
  keep: [
    [
      [643, 577], [662, 590], [650, 700], [662, 745], [600, 800], [672, 808], [672, 842], [640, 846], [634, 916],
      [624, 916], [608, 850], [536, 806], [536, 786], [614, 740],
    ],
  ],
  // the flat stump under the jumper: along the tail, then along the lower seam of the jumper
  cut: [
    [
      [168, 956], [175, 957.5], [183, 963], [195, 967.5], [210, 970], [228, 971], [246, 969.5], [264, 966], [280, 961.5],
      [294, 956], [306, 950.5], [312, 952.5], [320, 956], [334, 960], [348, 963], [362, 965], [376, 967], [390, 968.5],
      [404, 970], [418, 971], [432, 972], [460, 973], [488, 973], [516, 972], [530, 971], [544, 970], [558, 969],
      [572, 967], [586, 965], [600, 962], [614, 959], [628, 956], [632, 953], [640, 950], [640, 1012], [168, 1012],
    ],
  ],
};

/**
 * circle: centre and radius of the light circle, drawn again in the backdrop colour.
 * blob: the ground is a free shape; [a, b]: red value where it starts and where it is full.
 * holes: a point in each enclosed patch of ground that has another shade than the circle.
 * gaps: outlines in which every enclosed light patch is ground (between wires).
 * keep: outlines of light things that touch the ground (glass, a light bag).
 * cut: outlines of bits that go with the ground (a pale glow by the cheek).
 * zones: outline and lightness; inside it ground starts at this lightness, not at 205:
 *   lower for a floor shadow or a pale leaf, higher next to metal wires.
 * flat: the old cut-out is damaged, take the picture as it looks on white.
 * ring: the circle has a dark line around it, drop the line.
 * haze: outlines of grey puffs of smoke, they stay as a light haze.
 * match "mint": only the circle's own mint is ground, so a light green meadow stays.
 * shapes: drawn on the new ground, under the figure.
 * dim: how light the white and grey things inside `keep` stay (a white basket glares).
 * black: the ground is black up to this value, not light.
 * light: the copy for the light theme; black inside the figure stays, only `holes` and
 *   `gaps` are ground.
 * line: how soft and wide the dark line around the figure is, as in the other light
 *   drawings. Black took the place of the original one.
 * ink: outlines of grey scribbles on black and the grey that counts as full ink; on light
 *   they become dark lines.
 * tones: no ground at all, a pale grey drawing gets dark greys in the same order.
 */
const JOBS = [
  { name: "category-complete", ...circle(426.8) },
  {
    name: "delete-list",
    ...circle(426.8),
    holes: [[736, 142], [747, 117], [700, 140]],
    tint: 5,
    zones: [{ lo: 150, points: box(575, 40, 900, 315) }],
  },
  {
    name: "error",
    ...circle(),
    holes: [[527, 115], [526, 135], [506, 129], [507, 177], [500, 163], [291, 741]],
    haze: [box(225, 165, 375, 262), box(600, 232, 705, 318)],
    zones: [
      { lo: 180, points: box(455, 95, 565, 190) },
      { lo: 120, points: box(225, 165, 375, 262) },
      { lo: 120, points: box(600, 232, 705, 318) },
      { lo: 110, points: box(80, 722, 830, 830) },
    ],
  },
  { name: "invite-welcome", ...circle() },
  { name: "list-created", ...circle(), zones: [{ lo: 170, points: box(180, 765, 680, 861) }] },
  { name: "no-credits", ...circle() },
  { name: "premium-active", ...circle(), holes: [[583, 764]] },
  { name: "premium-upgrade", ...circle(447.5, 446) },
  { name: "shopping-finished", ...circle() },
  { name: "shopping-started", ...circle(), holes: [[416, 813]], zones: [{ lo: 120, points: box(200, 795, 780, 861) }] },
  {
    name: "silent-mode",
    ...circle(),
    holes: [[616, 706], [287, 644], [355, 648], [287, 596]],
    keep: [[[497, 411], [562, 411], [560, 506], [520, 506], [497, 470]]],
    zones: [{ lo: 120, points: box(60, 635, 830, 830) }],
  },
  { name: "notifications-empty", ...circle(), match: "mint" },
  { name: "kangur-icon", ...circle(406.8, 432.5) },
  {
    name: "home-hero",
    ...circle(412.3, 448.5, 377.6),
    flat: true,
    keep: [
      [[531, 361], [562, 366], [559, 380], [558, 392], [562, 400], [545, 420], [511, 420], [509, 397], [515, 389], [523, 383], [528, 376], [531, 368]],
      [[609, 394], [637, 404], [635, 414], [634, 426], [633, 437], [600, 445], [571, 445], [575, 437], [579, 430], [584, 423], [591, 416], [599, 409], [606, 404], [609, 400]],
    ],
    zones: [{ lo: 60, points: box(150, 806, 720, 864) }],
  },
  {
    name: "app-update",
    ...circle(516, 508.3, 505.8),
    ring: true,
    keep: [PHONE],
    holes: [[840, 800], [802, 747], [793, 787]],
    zones: [
      { lo: 110, points: box(790, 630, 960, 800) },
      { lo: 110, points: box(115, 605, 260, 780) },
      { lo: 90, points: box(60, 815, 930, 905) },
    ],
  },
  { name: "create-list-mascot", blob: [253, 238] },
  {
    name: "kangur-hero",
    blob: [238, 220],
    tintFrom: 0.07,
    holes: [[545, 360], [520, 380], [500, 450], [560, 540], [332, 446]],
    gaps: [
      [[512, 375], [530, 375], [548, 395], [543, 430], [552, 450], [562, 480], [580, 499], [538, 500], [505, 380]],
      [[677, 380], [745, 380], [745, 500], [701, 490], [703, 420], [677, 420]],
      box(510, 562, 745, 618),
      box(540, 350, 592, 373),
      box(738, 228, 788, 278),
    ],
    keep: [
      [[599, 330], [616, 330], [617, 345], [625, 360], [625, 380], [592, 380], [592, 362], [602, 345]],
      [[678, 422], [702, 422], [699, 490], [676, 490], [674, 438]],
    ],
    zones: [
      { lo: 95, points: box(130, 420, 490, 595) },
      { lo: 130, points: box(745, 400, 900, 590) },
      { lo: 130, points: box(250, 90, 370, 300) },
      { lo: 130, points: box(590, 80, 830, 235) },
      { lo: 170, points: box(738, 228, 788, 278) },
      { lo: 232, points: box(513, 372, 745, 503) },
      { lo: 243, points: box(590, 562, 720, 583) },
    ],
  },
  {
    name: "leave-shopping",
    blob: [253, 238],
    holes: [[430, 362], [386, 334], [474, 343], [698, 734], [549, 425]],
    zones: [
      { lo: 130, points: box(90, 120, 220, 230) },
      { lo: 130, points: box(700, 200, 840, 830) },
      { lo: 130, points: box(90, 560, 240, 830) },
      { lo: 90, points: box(200, 866, 820, 930) },
    ],
    shapes: [{ disc: [666.5, 761.5, 68.5, 68.5], fill: "backdrop" }],
    keep: [
      [[535, 315], [542, 307], [553, 308], [568, 313], [579, 323], [579, 330], [571, 335], [566, 341], [560, 353], [553, 351], [549, 362], [551, 385], [551, 405], [547, 430], [540, 448], [520, 400], [508, 396], [506, 380], [520, 360], [530, 342], [526, 338], [534, 330]],
      [[584, 358], [589, 348], [600, 343], [611, 350], [612, 362], [600, 390], [592, 385]],
    ],
  },
  {
    // The Przestrzeń tab: a white basket and round avatars on a see-through ground.
    name: "workspace-hero",
    flat: true,
    keep: [
      // the basket with its back rim
      [
        [206, 504], [211, 500], [235, 495], [262, 488], [290, 487], [300, 503], [455, 503], [455, 467], [491, 465],
        [491, 503], [735, 503], [768, 501], [801, 503], [801, 512], [797, 516], [787, 519], [779, 555], [768, 610],
        [758, 655], [752, 664], [735, 677], [720, 688], [707, 695], [600, 695], [420, 693], [320, 691], [270, 689],
        [261, 681], [257, 665], [240, 600], [225, 540], [222, 528], [210, 528], [206, 523],
      ],
      // the milk jug
      [
        [397, 431], [426, 431], [427, 437], [434, 443], [443, 449], [450, 458], [455, 470], [457, 482], [455, 490],
        [449, 497], [446, 504], [383, 504], [379, 498], [378, 480], [381, 467], [386, 455], [393, 446], [397, 438],
      ],
    ],
    holes: [[795, 440], [612, 492]],
    cut: [[[615, 185], [644, 185], [644, 196], [642, 206], [640, 216], [638, 225], [633, 234], [628, 238], [615, 230]]],
    zones: [{ lo: 110, points: box(110, 630, 920, 730) }],
    dim: 0.84,
    shapes: [
      { disc: [337, 170, 30, 30], fill: "backdrop" },
      { disc: [587, 218, 48, 48], fill: "backdrop" },
      { disc: [830, 243, 55, 55], fill: "backdrop" },
      { disc: [209, 429, 58, 58], fill: "backdrop" },
      { curve: [[343, 250], [370, 182], [434, 160]], line: "teal", alpha: 0.6, width: 3.5, dash: [9, 9] },
      { curve: [[386, 350], [418, 320], [464, 312]], line: "teal", alpha: 0.6, width: 3.5, dash: [9, 9] },
      { curve: [[556, 172], [600, 180], [634, 204]], line: "teal", alpha: 0.6, width: 3.5, dash: [9, 9] },
      { disc: [494, 148, 64, 64], fill: "raised" },
      { disc: [320, 314, 70, 70], fill: "raised" },
      { disc: [511, 308, 49, 49], fill: "raised" },
    ],
  },
  { name: "list-empty", tones: { from: [38, 49, 60], by: [58, 61, 64] }, floor: [[270, 789], [720, 789], [720, 850], [270, 850]] },
  { ...ON_BLACK, holes: [[503, 178]] },
  {
    ...ON_BLACK,
    light: true,
    // under the raised arm, then the loops of the squiggles
    holes: [[319, 423], [556, 122], [519, 160], [503, 178], [220, 239]],
    gaps: [box(740, 878, 834, 954)],
    line: 1.1,
    ink: [
      { full: 84, points: [[188, 148], [252, 148], [252, 255], [178, 255], [178, 207], [188, 207]] },
      { full: 84, points: box(366, 134, 398, 185) },
      { full: 84, points: box(406, 111, 425, 169) },
      { full: 84, points: box(492, 106, 588, 187) },
      { full: 84, points: box(519, 76, 593, 96) },
      { full: 150, points: box(738, 878, 832, 957) },
    ],
  },
];

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  return require(process.env.PLAYWRIGHT_PATH || "playwright");
}

/** Runs in the page: one drawing in, one WebP data URL out. */
async function darken({ url, job, colors }) {
  const im = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const w = im.naturalWidth;
  const h = im.naturalHeight;
  const N = w * h;
  const newCanvas = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d", { willReadFrequently: true })];
  };
  const [canvas, ctx] = newCanvas();
  ctx.drawImage(im, 0, 0);
  const src = ctx.getImageData(0, 0, w, h).data;

  /** Pixels inside the outlines get their value (1 unless the outline brings its own). */
  const maskOf = (outlines, valueOf = () => 1, soft = null) => {
    const mask = new Uint8Array(N);
    for (const outline of outlines ?? []) {
      const points = outline.points ?? outline;
      const [, c] = newCanvas();
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      const a = c.getImageData(0, 0, w, h).data;
      for (let k = 0; k < N; k++) {
        if (a[k * 4 + 3] > 127) mask[k] = valueOf(outline);
        if (soft) soft[k] = Math.max(soft[k], a[k * 4 + 3] / 255);
      }
    }
    return mask;
  };
  const neighbours = (k) => {
    const x = k % w;
    const out = [];
    if (x > 0) out.push(k - 1);
    if (x < w - 1) out.push(k + 1);
    if (k >= w) out.push(k - w);
    if (k < N - w) out.push(k + w);
    return out;
  };

  if (job.tones) {
    const floor = maskOf([job.floor]);
    const image = ctx.getImageData(0, 0, w, h);
    for (let k = 0; k < N; k++) {
      const grey = (src[k * 4] + src[k * 4 + 1] + src[k * 4 + 2]) / 3;
      const deep = floor[k] && grey > 237 ? -0.15 : Math.min(1, (255 - grey) / 45);
      for (let c = 0; c < 3; c++) image.data[k * 4 + c] = job.tones.from[c] + deep * job.tones.by[c];
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.92);
  }

  // The drawing as the light theme shows it: on white.
  const flat = new Float32Array(N * 3);
  for (let k = 0; k < N; k++) {
    const a = src[k * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) flat[k * 3 + c] = src[k * 4 + c] * a + 255 * (1 - a);
  }
  let MINT = [255, 255, 255];
  if (job.black) MINT = [0, 0, 0];
  else if (job.circle) MINT = [223, 245, 241];
  else if (job.blob) MINT = [job.blob[1], 246, 243];
  const [cx, cy, r] = job.circle ?? [0, 0, 0];
  const radiusAt = (k) => Math.hypot((k % w) + 0.5 - cx, Math.floor(k / w) + 0.5 - cy);
  if (job.ring) {
    for (let k = 0; k < N; k++) {
      const d = radiusAt(k);
      if (Math.abs(d - r) > 4) continue;
      for (let c = 0; c < 3; c++) flat[k * 3 + c] = d < r ? MINT[c] : 255;
    }
  }

  // 1. Ground.
  const keepEdge = new Float32Array(N);
  const keep = maskOf(job.keep, undefined, keepEdge);
  const zone = maskOf(job.zones, (outline) => outline.lo);
  const alpha = (k) => (job.flat ? 255 : src[k * 4 + 3]);
  const cut = maskOf(job.cut);
  const groundLike = (k) => {
    if (cut[k]) return true;
    if (keep[k]) return false;
    if (alpha(k) < 8) return true;
    const red = flat[k * 3];
    const green = flat[k * 3 + 1];
    const blue = flat[k * 3 + 2];
    const min = Math.min(red, green, blue);
    if (job.black) return Math.max(red, green, blue) <= job.black;
    if (job.match === "mint" && radiusAt(k) < r - 4) {
      const s = (red + green + blue) / (MINT[0] + MINT[1] + MINT[2]);
      if (s < 0.8 || s > 1.04) return false;
      return Math.hypot(red / s - MINT[0], green / s - MINT[1], blue / s - MINT[2]) <= 10;
    }
    const warm = zone[k] && zone[k] <= 130 ? 16 : 0; // a floor shadow may be a little warm
    return min >= (zone[k] || 205) && green >= red - 8 - warm / 2 && blue >= red - 18 - warm;
  };
  const ground = new Uint8Array(N);
  const flood = (from) => {
    const stack = [...from];
    while (stack.length) {
      const k = stack.pop();
      if (ground[k] || !groundLike(k)) continue;
      ground[k] = 1;
      stack.push(...neighbours(k));
    }
  };
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  flood(border);
  flood((job.holes ?? []).map(([x, y]) => y * w + x));

  /** Connected patches of pixels that pass the test. */
  const patches = (test) => {
    const seen = new Uint8Array(N);
    const out = [];
    for (let start = 0; start < N; start++) {
      if (seen[start] || !test(start)) continue;
      seen[start] = 1;
      const patch = [start];
      for (let p = 0; p < patch.length; p++) {
        for (const k of neighbours(patch[p])) {
          if (seen[k] || !test(k)) continue;
          seen[k] = 1;
          patch.push(k);
        }
      }
      out.push(patch);
    }
    return out;
  };
  const meanOf = (patch) =>
    [0, 1, 2].map((c) => patch.reduce((sum, k) => sum + flat[k * 3 + c], 0) / patch.length);
  // Enclosed ground in the circle's own shade, and lone specks left by the old cut-out.
  const gaps = maskOf(job.gaps);
  for (const patch of patches((k) => !ground[k] && groundLike(k))) {
    const mint = () =>
      !job.light && (job.circle || job.blob) && Math.hypot(...meanOf(patch).map((v, c) => v - MINT[c])) < 14;
    const gap = patch.length > 2 && patch.filter((k) => gaps[k]).length > patch.length / 2;
    if (gap || (patch.length >= 40 && mint())) for (const k of patch) ground[k] = 1;
  }
  for (const patch of patches((k) => !ground[k])) {
    if (patch.length > (job.speck ?? 26) || patch.some((k) => keep[k])) continue;
    for (const k of patch) {
      ground[k] = 1;
      for (let c = 0; c < 3; c++) flat[k * 3 + c] = job.circle && radiusAt(k) < r ? MINT[c] : 255;
    }
  }

  // The black line around the figure: the big parts and the crumbs right next to them.
  const body = new Uint8Array(N);
  const line = new Float32Array(N);
  const lineColour = new Float32Array(N * 3);
  if (job.line) {
    const softened = () => {
      const [sharp, sctx] = newCanvas();
      const image = sctx.createImageData(w, h);
      for (let k = 0; k < N; k++) image.data[k * 4 + 3] = body[k] * 255;
      sctx.putImageData(image, 0, 0);
      const [, bctx] = newCanvas();
      bctx.filter = `blur(${job.line}px)`;
      bctx.drawImage(sharp, 0, 0);
      const a = bctx.getImageData(0, 0, w, h).data;
      return (k) => a[k * 4 + 3] / 255;
    };
    /** The line is a very dark shade of what it goes around: brown, green or grey. */
    const shade = () => {
      const [sharp, sctx] = newCanvas();
      const image = sctx.createImageData(w, h);
      for (let k = 0; k < N; k++) if (body[k]) image.data.set([flat[k * 3], flat[k * 3 + 1], flat[k * 3 + 2], 255], k * 4);
      sctx.putImageData(image, 0, 0);
      const [, bctx] = newCanvas();
      bctx.filter = "blur(4px)";
      bctx.drawImage(sharp, 0, 0);
      return bctx.getImageData(0, 0, w, h).data;
    };
    const parts = patches((k) => !ground[k]);
    const take = (part) => part.forEach((k) => (body[k] = 1));
    parts.filter((part) => part.length > 60000).forEach(take);
    const by = softened();
    parts.filter((part) => !body[part[0]] && part.some((k) => by(k) > 0.02)).forEach(take);
    const cover = softened();
    for (let k = 0; k < N; k++) if (ground[k]) line[k] = Math.max(0, Math.min(1, (cover(k) - 0.06) / 0.12));
    const around = shade();
    for (let k = 0; k < N * 3; k++) lineColour[k] = 0.22 * around[Math.floor(k / 3) * 4 + (k % 3)];
  }

  // 2. Edges. P = a * figure + (1 - a) * ground: the figure's colour is looked up among the
  //    pixels further inside, the ground's is the lightest one close by.
  const dist = new Uint8Array(N).fill(9);
  let ring = [];
  for (let k = 0; k < N; k++) {
    if (!ground[k]) continue;
    dist[k] = 0;
    ring.push(k);
  }
  for (let step = 1; step <= 6; step++) {
    const next = [];
    for (const k of ring) {
      for (const n of neighbours(k)) {
        if (dist[n] !== 9) continue;
        dist[n] = step;
        next.push(n);
      }
    }
    ring = next;
  }
  const near = (k, by) => {
    const x = k % w;
    const y = (k - x) / w;
    const out = [];
    for (let ny = Math.max(0, y - by); ny <= Math.min(h - 1, y + by); ny++) {
      for (let nx = Math.max(0, x - by); nx <= Math.min(w - 1, x + by); nx++) out.push(ny * w + nx);
    }
    return out;
  };
  const share = new Float32Array(N).fill(1);
  const WEIGHT = [0, 1, 0.75, 0.35];
  const colorAt = (k) => {
    if (job.flat || src[k * 4 + 3] < 8) return [flat[k * 3], flat[k * 3 + 1], flat[k * 3 + 2]];
    return [src[k * 4], src[k * 4 + 1], src[k * 4 + 2]];
  };
  const oldGround = new Float32Array(N * 3);
  const faint = [];
  for (let k = 0; k < N; k++) {
    const d = dist[k];
    if (d < 1 || d > 3 || body[k]) continue;
    const P = colorAt(k);
    let G = null;
    let light = -1;
    const inner = [];
    let deep = [];
    let deepest = 0;
    for (const n of near(k, 4)) {
      if (ground[n]) {
        const l = (flat[n * 3] + flat[n * 3 + 1] + flat[n * 3 + 2]) * (job.black ? -1 : 1) + 800;
        if (l > light) {
          light = l;
          G = [flat[n * 3], flat[n * 3 + 1], flat[n * 3 + 2]];
        }
      } else if (dist[n] > d && alpha(n) > 200) {
        const depth = Math.min(dist[n], 5);
        if (depth > deepest) [deepest, deep] = [depth, []];
        if (depth === deepest) deep.push(colorAt(n));
        inner.push(colorAt(n));
      }
    }
    if (!G) continue;
    // A thin line has no pixels further inside: take the one least like the ground.
    if (!inner.length) {
      let far = 40;
      for (const n of near(k, 3)) {
        if (ground[n]) continue;
        const c = colorAt(n);
        const away = Math.hypot(c[0] - G[0], c[1] - G[1], c[2] - G[2]);
        if (away > far) [far, inner[0]] = [away, c];
      }
      deep = inner;
    }
    /** Share of the figure: the middle of the good matches, else the best one within `by`. */
    const shareFrom = (colors, by) => {
      const good = [];
      let best = [by, null];
      for (const F of colors) {
        const v = F.map((f, c) => f - G[c]);
        const len = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
        if (len < 1600) continue;
        const a = Math.max(0, Math.min(1, v.reduce((s, f, c) => s + f * (P[c] - G[c]), 0) / len));
        const off = Math.hypot(...P.map((p, c) => p - (G[c] + a * v[c])));
        if (off < 22) good.push(a);
        if (off < best[0]) best = [off, a];
      }
      good.sort((a, b) => a - b);
      return good.length ? good[good.length >> 1] : best[1];
    };
    // First the pixels furthest inside, the nearer ones carry the light rim themselves.
    const a = shareFrom(deep, 40) ?? shareFrom(inner, d < 3 ? 70 : 22);
    if (a === null) {
      // Nothing darker close by: the smooth edge of an outline from `keep`, or a whisker
      // and a smudge as faint as the ground's own shading.
      if (keep[k]) share[k] = keepEdge[k];
      else if (d === 1 && Math.hypot(...P.map((p, c) => p - G[c])) < 60) faint.push(k);
      continue;
    }
    share[k] = 1 - (1 - a) * WEIGHT[d];
    for (let c = 0; c < 3; c++) oldGround[k * 3 + c] = G[c];
  }
  for (const k of faint) ground[k] = 1;

  // 3. New ground.
  const [T, TEAL] = [colors.backdrop, colors.teal];
  const haze = maskOf(job.haze);
  const [, gctx] = newCanvas();
  const g = gctx.createImageData(w, h);
  const layer = (i, rgb, a) => {
    const under = g.data[i + 3] / 255;
    const out = a + under * (1 - a);
    if (out <= 0) return;
    for (let c = 0; c < 3; c++) {
      g.data[i + c] = (rgb[c] * a + g.data[i + c] * under * (1 - a)) / out;
    }
    g.data[i + 3] = out * 255;
  };
  for (let k = 0; k < N; k++) {
    const i = k * 4;
    const P = [flat[k * 3], flat[k * 3 + 1], flat[k * 3 + 2]];
    let cover;
    if (job.circle) cover = Math.max(0, Math.min(1, r - radiusAt(k) + 0.5));
    else if (!job.blob) cover = 0;
    else cover = Math.max(0, Math.min(1, (job.blob[0] - P[0]) / (job.blob[0] - job.blob[1])));
    if (!ground[k]) {
      // Under the figure: the circle goes on, a free shape is guessed from the ground nearby.
      if (dist[k] > 6) continue;
      if (job.blob) {
        let best = 0;
        for (const n of [-4, -3, -2, -1, 1, 2, 3, 4].flatMap((s) => [k + s, k + s * w])) {
          if (n < 0 || n >= N || !ground[n]) continue;
          const red = flat[n * 3];
          best = Math.max(best, (job.blob[0] - red) / (job.blob[0] - job.blob[1]));
        }
        cover = Math.max(0, Math.min(1, best));
      }
      if (cover > 0) layer(i, T, cover);
      continue;
    }
    if (cover > 0) layer(i, T, cover);
    if (job.black || !(job.circle || job.blob)) continue;
    const base = MINT.map((m) => 255 + (m - 255) * cover);
    const ratio = P.map((p, c) => Math.min(1, p / base[c]));
    const dark = Math.max(0, 1 - Math.max(...ratio) - 0.015);
    const tint = Math.max(0, (ratio[1] + ratio[2]) / 2 - ratio[0] - (job.tintFrom ?? 0.03));
    if (dark > 0) layer(i, [0, 0, 0], Math.min(0.75, dark * (job.shadow ?? 0.9)));
    if (tint > 0) layer(i, TEAL, Math.min(0.9, tint * (job.tint ?? 3.2)));
    if (haze[k]) {
      const off = Math.hypot(...P.map((p, c) => p - base[c]));
      layer(i, [196, 205, 213], 0.5 * Math.max(0, Math.min(1, (off - 8) / 16)));
    }
  }
  ctx.clearRect(0, 0, w, h);
  gctx.putImageData(g, 0, 0);
  ctx.drawImage(gctx.canvas, 0, 0);
  for (const shape of job.shapes ?? []) {
    ctx.beginPath();
    if (shape.disc) ctx.ellipse(...shape.disc, 0, 0, Math.PI * 2);
    else {
      const [from, bend, to] = shape.curve;
      ctx.moveTo(...from);
      ctx.quadraticCurveTo(...bend, ...to);
    }
    const css = (name, a = 1) => `rgba(${colors[name].join(",")},${a})`;
    if (shape.fill) {
      ctx.fillStyle = css(shape.fill);
      ctx.fill();
    }
    if (shape.line) {
      ctx.strokeStyle = css(shape.line, shape.alpha);
      ctx.lineWidth = shape.width;
      ctx.lineCap = "round";
      ctx.setLineDash(shape.dash ?? []);
      ctx.stroke();
    }
  }

  // 4. Figure.
  const [, fctx] = newCanvas();
  const f = fctx.createImageData(w, h);
  const ink = maskOf(job.ink, (outline) => outline.full);
  for (let k = 0; k < N; k++) {
    const i = k * 4;
    const P = colorAt(k);
    if (ink[k] && !body[k] && !line[k] && Math.max(...P) - Math.min(...P) < 24) {
      f.data.set([84, 92, 96, 255 * Math.max(0, Math.min(1, (Math.max(...P) - 14) / (ink[k] - 14)))], i);
      continue;
    }
    if (line[k]) f.data.set([...lineColour.subarray(k * 3, k * 3 + 3), 255 * line[k]], i);
    if (ground[k]) continue;
    const a = share[k];
    if (a < 0.04) continue;
    let by = 1;
    if (job.dim && keep[k]) {
      const colour = Math.max(0, Math.min(1, (Math.max(...P) - Math.min(...P) - 50) / 70));
      by = job.dim + (1 - job.dim) * colour;
    }
    for (let c = 0; c < 3; c++) {
      f.data[i + c] = (a < 1 ? (P[c] - (1 - a) * oldGround[k * 3 + c]) / a : P[c]) * by;
    }
    f.data[i + 3] = Math.round(a * alpha(k));
  }
  fctx.putImageData(f, 0, 0);
  ctx.drawImage(fctx.canvas, 0, 0);
  return canvas.toDataURL("image/webp", 0.9);
}

async function main() {
  const { chromium } = loadPlaywright();
  mkdirSync(OUT, { recursive: true });
  mkdirSync(LIGHT_OUT, { recursive: true });
  const only = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent("<html><body></body></html>");
  for (const job of JOBS) {
    if (only.length && !only.includes(job.name)) continue;
    const file = job.file ?? `${job.name}.webp`;
    const src = readFileSync(path.join(BRAND, file));
    const url = `data:image/${path.extname(file).slice(1)};base64,${src.toString("base64")}`;
    const colors = job.light ? { ...COLORS, backdrop: LIGHT_BACKDROP } : COLORS;
    const dataUrl = await page.evaluate(darken, { url, job, colors });
    const out = Buffer.from(dataUrl.split(",")[1], "base64");
    writeFileSync(path.join(job.light ? LIGHT_OUT : OUT, `${job.name}.webp`), out);
    console.log(`${job.name}.webp`, job.light ? "light" : "dark", src.length, "->", out.length);
  }
  await browser.close();
}

await main();
