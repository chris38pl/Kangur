import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PHOTO_CHECK_PAUSE_MS,
  PHOTO_TIMEOUT_MS,
  isPhotoCheckDue,
  photoUrlOf,
  refreshProfilePhoto,
  syncProfilePhoto,
  type ClerkPicture,
  type ProfilePhotoDeps,
} from "@/lib/photos/profilePhoto";

const PHOTO = "https://img.clerk.com/eyJ0eXBlIjoicHJveHkifQ";
const DRAWN = "https://img.clerk.com/eyJ0eXBlIjoiZGVmYXVsdCJ9";
const NOON = Date.UTC(2026, 11, 15, 12);
const USER = { id: "u1", clerkId: "c1" };

function world(picture: ClerkPicture | (() => Promise<ClerkPicture>)) {
  const saved: Array<{ userId: string; photoUrl: string | null; askedAt: Date }> = [];
  const deps: ProfilePhotoDeps = {
    clerkPicture: async () => (typeof picture === "function" ? picture() : picture),
    savePhoto: async (userId, photoUrl, askedAt) => {
      saved.push({ userId, photoUrl, askedAt });
    },
    now: () => NOON,
  };
  return { deps, saved };
}

test("a picture the person has is kept with the time of the question", async () => {
  const { deps, saved } = world({ hasImage: true, imageUrl: PHOTO });
  assert.equal(await syncProfilePhoto(USER, deps), PHOTO);
  assert.deepEqual(saved, [{ userId: "u1", photoUrl: PHOTO, askedAt: new Date(NOON) }]);
});

test("an avatar drawn by Clerk is no picture, and a removed picture is cleared", async () => {
  const { deps, saved } = world({ hasImage: false, imageUrl: DRAWN });
  assert.equal(await syncProfilePhoto(USER, deps), null);
  assert.deepEqual(saved.map((s) => s.photoUrl), [null]);
});

test("only an https address is kept: a wrong one would break the whole member list", () => {
  assert.equal(photoUrlOf({ hasImage: true, imageUrl: PHOTO }), PHOTO);
  assert.equal(photoUrlOf({ hasImage: true, imageUrl: null }), null);
  assert.equal(photoUrlOf({ hasImage: true, imageUrl: "" }), null);
  assert.equal(photoUrlOf({ hasImage: true, imageUrl: "http://img.clerk.com/x" }), null);
  assert.equal(photoUrlOf({ hasImage: true, imageUrl: "https://" }), null);
});

test("opening the app asks Clerk the first time and then once per pause", () => {
  assert.equal(isPhotoCheckDue(null, NOON), true);
  assert.equal(isPhotoCheckDue(new Date(NOON), NOON), false);
  assert.equal(isPhotoCheckDue(new Date(NOON - PHOTO_CHECK_PAUSE_MS + 1), NOON), false);
  assert.equal(isPhotoCheckDue(new Date(NOON - PHOTO_CHECK_PAUSE_MS), NOON), true);
});

test("Clerk failing or too slow: nothing is written and the app opening does not notice", async (t) => {
  const failing = world(() => Promise.reject(new Error("Too Many Requests")));
  await refreshProfilePhoto(USER, failing.deps);
  await assert.rejects(syncProfilePhoto(USER, failing.deps), /Too Many Requests/);
  assert.deepEqual(failing.saved, []);

  t.mock.timers.enable({ apis: ["setTimeout"] });
  const slow = world(() => new Promise<ClerkPicture>(() => undefined));
  const pending = refreshProfilePhoto(USER, slow.deps);
  t.mock.timers.tick(PHOTO_TIMEOUT_MS + 1);
  await pending;
  assert.deepEqual(slow.saved, []);
});
