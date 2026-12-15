/**
 * Changing and removing my picture in Profile: the screen may say it worked only when Clerk
 * answered, and every line of that screen is there in all ten languages.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { changePhoto, removePhoto } from "@/features/profile/profile-photo";

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES = ["pl", "en", "de", "fr", "es", "it", "cs", "ru", "uk", "be"];
const file = new Blob(["drawing"], { type: "image/png" });
const NEW_PICTURE = { id: "img_new", publicUrl: "https://img.clerk.com/new" };
const EMPTY_ANSWER = { id: undefined, publicUrl: null };

/** Clerk for one signed-in person. `network: false` is the phone library offline: no error. */
function clerkWith({ network }: { network: boolean }) {
  const sent: (Blob | null)[] = [];
  const person = (hasImage: boolean) => ({
    hasImage,
    async setProfileImage(params: { file: Blob | null }) {
      sent.push(params.file);
      if (!network) return EMPTY_ANSWER;
      clerk.user = person(params.file !== null);
      return params.file ? NEW_PICTURE : EMPTY_ANSWER;
    },
  });
  const clerk = { user: person(true) };
  return { clerk, sent };
}

describe("changing my picture", () => {
  it("works when Clerk answers with the new picture", async () => {
    const { clerk, sent } = clerkWith({ network: true });
    await changePhoto(clerk.user, file);
    assert.deepEqual(sent, [file]);
  });

  it("works when the answer has only the id or only the address", async () => {
    for (const answer of [
      { ...NEW_PICTURE, id: undefined },
      { ...NEW_PICTURE, publicUrl: null },
    ]) {
      await changePhoto({ hasImage: true, setProfileImage: () => Promise.resolve(answer) }, file);
    }
  });

  it("fails without a network, although Clerk's library says nothing", async () => {
    const { clerk } = clerkWith({ network: false });
    await assert.rejects(changePhoto(clerk.user, file));
  });

  it("passes on an error from Clerk", async () => {
    const refused = new Error("too big");
    const user = { hasImage: true, setProfileImage: () => Promise.reject(refused) };
    await assert.rejects(changePhoto(user, file), refused);
  });
});

describe("removing my picture", () => {
  it("works when the person has no picture afterwards", async () => {
    const { clerk, sent } = clerkWith({ network: true });
    await removePhoto(clerk);
    assert.deepEqual(sent, [null]);
    assert.equal(clerk.user.hasImage, false);
  });

  it("fails without a network: the picture is still there", async () => {
    const { clerk } = clerkWith({ network: false });
    await assert.rejects(removePhoto(clerk));
    assert.equal(clerk.user.hasImage, true);
  });

  it("passes on an error from Clerk", async () => {
    const refused = new Error("not now");
    const user = { hasImage: true, setProfileImage: () => Promise.reject(refused) };
    await assert.rejects(removePhoto({ user }), refused);
  });
});

describe("the screen where I change or remove my picture", () => {
  it("has every line in all ten languages", () => {
    const screen = readFileSync(path.join(here, "account-details-screen.tsx"), "utf8");
    const keys = [
      ...screen.matchAll(/"((?:auth|common|feedback|name|profile)\.[A-Za-z.]+)"/g),
    ].map((match) => match[1]!);
    for (const key of ["profile.changePhotoFailed", "profile.removePhotoFailed"]) {
      assert.ok(keys.includes(key), key);
    }
    for (const locale of LOCALES) {
      const texts: unknown = JSON.parse(
        readFileSync(path.join(here, `../../lib/i18n/${locale}.json`), "utf8"),
      );
      for (const key of keys) {
        const line = key
          .split(".")
          .reduce((part, name) => (part as Record<string, unknown> | undefined)?.[name], texts);
        assert.ok(typeof line === "string" && line.trim(), `${locale}: ${key}`);
      }
    }
  });
});
