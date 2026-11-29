/**
 * Icons of "Kangur TEST" (EXPO_PUBLIC_APP_ENV=preview), made from the store icons:
 * an orange band with "TEST" across the bottom, so the test app never looks like the
 * store app on the home screen.
 *
 * sharp is not a dependency of the app. Install it in any folder and point NODE_PATH there:
 *   npm i --prefix "$TEMP/kangur-icons" sharp
 *   NODE_PATH="$TEMP/kangur-icons/node_modules" node scripts/generate-test-icons.js
 */
const path = require("path");
const sharp = require("sharp");

const SIZE = 1024;
const BAND = "#EA580C";
const TEXT = "#FFFFFF";
const DIR = path.join(__dirname, "..", "assets", "images");

function band({ top, fill }) {
  return Buffer.from(`<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="${top}" width="${SIZE}" height="${SIZE - top}" fill="${fill}"/>
  <rect x="0" y="${top}" width="${SIZE}" height="10" fill="#FFFFFF" fill-opacity="0.85"/>
</svg>`);
}

/** "TEST", centred on x, its capital letters centred on capsMiddle. */
function label({ capsMiddle, fontSize, fill }) {
  // Arial Bold capitals are about 0.716 em tall: put the baseline half of that below the middle.
  const baseline = Math.round(capsMiddle + fontSize * 0.358);
  return Buffer.from(`<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
  <text x="${SIZE / 2}" y="${baseline}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="${Math.round(fontSize * 0.04)}" fill="${fill}">TEST</text>
</svg>`);
}

async function write(name, image) {
  await image.png().toFile(path.join(DIR, name));
  console.log("wrote", name);
}

async function main() {
  const src = (name) => sharp(path.join(DIR, name)).resize(SIZE, SIZE);

  // iOS: a full square without transparency; iOS rounds the corners itself.
  const square = await src("icon-ios.png")
    .composite([
      { input: band({ top: 740, fill: BAND }) },
      { input: label({ capsMiddle: 872, fontSize: 170, fill: TEXT }) },
    ])
    .png()
    .toBuffer();
  await write("icon-ios-test.png", sharp(square).removeAlpha());

  // Round icon with transparent corners (Android before 8, Expo's default): the band stays
  // inside the circle.
  const round = await src("icon.png")
    .composite([{ input: band({ top: 720, fill: BAND }), blend: "atop" }])
    .png()
    .toBuffer();
  await write(
    "icon-test.png",
    sharp(round).composite([
      { input: label({ capsMiddle: 840, fontSize: 150, fill: TEXT }) },
    ]),
  );

  // Adaptive icon (Android 8+): launchers cut the layer to a circle or a rounded square, and
  // only the middle 66 of 108 dp is safe. The text stays inside that circle (r = 313 px).
  await write(
    "android-icon-foreground-test.png",
    src("android-icon-foreground.png").composite([
      { input: band({ top: 680, fill: BAND }) },
      { input: label({ capsMiddle: 760, fontSize: 96, fill: TEXT }) },
    ]),
  );

  // Themed icon (Android 13+): one colour, so the band is solid and the text is cut out of it.
  const monoBand = await sharp({
    create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: band({ top: 680, fill: "#FFFFFF" }) },
      { input: label({ capsMiddle: 760, fontSize: 96, fill: "#000000" }), blend: "dest-out" },
    ])
    .png()
    .toBuffer();
  const monoBase = await src("android-icon-monochrome.png")
    .composite([
      {
        input: Buffer.from(`<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="680" width="${SIZE}" height="${SIZE - 680}" fill="#000"/>
</svg>`),
        blend: "dest-out",
      },
    ])
    .png()
    .toBuffer();
  await write(
    "android-icon-monochrome-test.png",
    sharp(monoBase).composite([{ input: monoBand }]),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
