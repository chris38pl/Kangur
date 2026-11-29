import assert from "node:assert/strict";
import test from "node:test";

import {
  removeUploadedFiles,
  uploadedFileKeys,
  type RemoveFiles,
} from "./uploadedFiles.ts";

test("every attachment key once, rows without a picture skipped", () => {
  assert.deepEqual(
    uploadedFileKeys([
      { attachmentKey: "a_photo.jpg" },
      { attachmentKey: null },
      { attachmentKey: "  " },
      { attachmentKey: "b_photo.jpg" },
      { attachmentKey: "a_photo.jpg" },
    ]),
    ["a_photo.jpg", "b_photo.jpg"],
  );
});

test("an account without files makes no call to UploadThing", async () => {
  let calls = 0;
  const remove: RemoveFiles = async () => {
    calls += 1;
    return { success: true, deletedCount: 0 };
  };
  assert.deepEqual(await removeUploadedFiles([], remove), { kind: "none" });
  assert.equal(calls, 0);
});

test("the files of the account are removed in one call", async () => {
  const seen: string[][] = [];
  const remove: RemoveFiles = async (keys) => {
    seen.push(keys);
    return { success: true, deletedCount: keys.length };
  };
  assert.deepEqual(await removeUploadedFiles(["a", "b"], remove), {
    kind: "removed",
    count: 2,
    deleted: 2,
  });
  assert.deepEqual(seen, [["a", "b"]]);
});

test("an UploadThing error is reported, never thrown", async () => {
  const outage: RemoveFiles = async () => {
    throw new Error("UploadThing is down");
  };
  assert.deepEqual(await removeUploadedFiles(["a"], outage), {
    kind: "failed",
    count: 1,
    reason: "UploadThing is down",
  });

  // No token: the client throws before it returns a promise.
  const noToken: RemoveFiles = () => {
    throw new Error("Missing token");
  };
  assert.deepEqual(await removeUploadedFiles(["a"], noToken), {
    kind: "failed",
    count: 1,
    reason: "Missing token",
  });

  const refused: RemoveFiles = async () => ({ success: false, deletedCount: 0 });
  assert.deepEqual(await removeUploadedFiles(["a"], refused), {
    kind: "failed",
    count: 1,
    reason: "not_successful",
  });
});

test("a slow UploadThing does not hold the deletion", async () => {
  const slow: RemoveFiles = () =>
    new Promise((resolve) => setTimeout(() => resolve({ success: true, deletedCount: 1 }), 1_000));
  const started = Date.now();
  const outcome = await removeUploadedFiles(["a"], slow, 20);
  assert.deepEqual(outcome, { kind: "failed", count: 1, reason: "timeout" });
  assert.ok(Date.now() - started < 900);
});
