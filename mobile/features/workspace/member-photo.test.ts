import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { memberPhotoUri } from "@/features/workspace/member-photo";

const PHOTO = "https://img.clerk.com/eyJ0eXBlIjoicHJveHkifQ";

describe("the address of a profile picture on the member list", () => {
  it("asks Clerk for a small square, sharp on this screen", () => {
    assert.equal(memberPhotoUri(PHOTO, 40, 1), `${PHOTO}?width=40&height=40&fit=crop`);
    assert.equal(memberPhotoUri(PHOTO, 40, 2.625), `${PHOTO}?width=105&height=105&fit=crop`);
    assert.equal(memberPhotoUri(PHOTO, 40, 3), `${PHOTO}?width=120&height=120&fit=crop`);
    assert.equal(memberPhotoUri(`${PHOTO}?v=2`, 40, 3), `${PHOTO}?v=2&width=120&height=120&fit=crop`);
  });

  it("leaves an address from elsewhere as it is", () => {
    assert.equal(memberPhotoUri("https://example.com/a.png", 40, 3), "https://example.com/a.png");
  });

  it("gives no address when there is no picture, so the first letter is shown", () => {
    assert.equal(memberPhotoUri(null, 40, 3), null);
    assert.equal(memberPhotoUri("", 40, 3), null);
    assert.equal(memberPhotoUri("http://img.clerk.com/x", 40, 3), null);
    assert.equal(memberPhotoUri("file:///etc/hosts", 40, 3), null);
  });
});
