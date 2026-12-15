/**
 * A picture that cannot be opened must not close the app (Android, found on 15 XII 2026).
 *
 * When its crop screen fails, expo-image-picker 57 throws outside the promise, so JavaScript cannot
 * catch it. Our patch rejects the call instead, as version 58 does. Expo ships this library already
 * compiled, so the patch works only when Android builds it from source.
 * With Expo SDK 58 remove the patch and the "buildFromSource" entry.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file: string) => readFileSync(path.join(mobile, file), "utf8");
const pkg = JSON.parse(read("package.json"));

test("the patch is for the installed version of expo-image-picker", () => {
  const { version } = JSON.parse(read("node_modules/expo-image-picker/package.json"));
  const patch = pkg.pnpm.patchedDependencies[`expo-image-picker@${version}`];
  assert.ok(patch, `no patch for expo-image-picker ${version}`);
  assert.ok(existsSync(path.join(mobile, patch)));
});

test("the installed code rejects the call when the crop screen fails", () => {
  const source = read(
    "node_modules/expo-image-picker/android/src/main/java/expo/modules/imagepicker/contracts/CropImageContract.kt",
  );
  assert.match(source, /result\.uriContent \?: return ImagePickerContractResult\.Error/);
  assert.doesNotMatch(source, /requireNotNull\(result\.uriContent\)/);
});

test("Android builds the library from source, otherwise the patch changes nothing", () => {
  assert.ok(pkg.expo.autolinking.android.buildFromSource.includes("expo-image-picker"));
});

test("Profil says so when the picture cannot be opened", () => {
  assert.match(
    read("features/profile/account-details-screen.tsx"),
    /try \{\s+const result = await ImagePicker\.launchImageLibraryAsync\([^)]+\);[^}]+\} catch \{[^}]+profile\.photoUnreadable/,
  );
  for (const file of readdirSync(path.join(mobile, "lib/i18n"))) {
    if (!file.endsWith(".json")) continue;
    assert.ok(JSON.parse(read(`lib/i18n/${file}`)).profile.photoUnreadable, file);
  }
});
