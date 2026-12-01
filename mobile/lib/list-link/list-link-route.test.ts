/**
 * Run from mobile/: pnpm test:list-link
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  PENDING_LIST_LINK_MAX_AGE_MS,
  clearPendingListLink,
  listLinkFromParam,
  listLinkRoute,
  pendingListLinkPath,
  rememberListLinkForSignIn,
} from "./list-link-route.ts";

test("a list link from the site becomes the /lista route", () => {
  assert.equal(listLinkRoute("kangur://lista#l=WzEsInBsIl0"), "/lista?d=WzEsInBsIl0");
  assert.equal(listLinkRoute("kangur-test://lista#l=abc_-1"), "/lista?d=abc_-1");
  assert.equal(listLinkRoute("/lista#l=abc"), "/lista?d=abc");
  assert.equal(listLinkRoute("lista/#l=abc"), "/lista?d=abc");
});

test("other addresses are left alone", () => {
  assert.equal(listLinkRoute("kangur://invite/abc"), null);
  assert.equal(listLinkRoute("kangur://lista"), null);
  assert.equal(listLinkRoute("kangur://lista#t=abc"), null);
  assert.equal(listLinkRoute("kangur://nielista#l=abc"), null);
  assert.equal(listLinkRoute("kangur://lista#l=<script>"), null);
  assert.equal(listLinkRoute(`kangur://lista#l=${"a".repeat(40_000)}`), null);
});

test("the route parameter goes back to the end of the link", () => {
  assert.equal(listLinkFromParam("abc_-1"), "#l=abc_-1");
  assert.equal(listLinkFromParam(["abc"]), "#l=abc");
  assert.equal(listLinkFromParam(""), null);
  assert.equal(listLinkFromParam("a b"), null);
  assert.equal(listLinkFromParam(undefined), null);
});

test("a list waits for sign-in for half an hour", () => {
  clearPendingListLink();
  rememberListLinkForSignIn("/lista?d=abc", 1000);
  assert.equal(pendingListLinkPath(1000 + PENDING_LIST_LINK_MAX_AGE_MS), "/lista?d=abc");
  assert.equal(pendingListLinkPath(1001 + PENDING_LIST_LINK_MAX_AGE_MS), null);
  rememberListLinkForSignIn("/(tabs)", 2000);
  assert.equal(pendingListLinkPath(2000), null);
  clearPendingListLink();
});
