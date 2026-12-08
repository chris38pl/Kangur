import assert from "node:assert/strict";
import test from "node:test";

import {
  hrefWith,
  matchesQuery,
  pageOf,
  passesTagged,
  readChoice,
  readPage,
  readQuery,
  readTaggedFilter,
  searchKey,
  taggedParam,
} from "@/lib/admin/listParams";

test("account switch: hidden by default, 1 shows them too, tylko shows only them", () => {
  assert.equal(readTaggedFilter(undefined), "hide");
  assert.equal(readTaggedFilter("1"), "show");
  assert.equal(readTaggedFilter("tylko"), "only");
  assert.equal(readTaggedFilter(["tylko", "1"]), "only");
  assert.equal(readTaggedFilter("tak"), "hide");

  for (const filter of ["hide", "show", "only"] as const) {
    assert.equal(readTaggedFilter(taggedParam(filter) ?? undefined), filter);
  }

  assert.equal(passesTagged("regular", "hide"), true);
  assert.equal(passesTagged("own", "hide"), false);
  assert.equal(passesTagged("store_review", "only"), true);
  assert.equal(passesTagged("regular", "only"), false);
  assert.equal(passesTagged("test", "show"), true);
});

test("page, choice and query: anything odd falls back", () => {
  assert.equal(readPage(undefined), 1);
  assert.equal(readPage("3"), 3);
  assert.equal(readPage("0"), 1);
  assert.equal(readPage("-2"), 1);
  assert.equal(readPage("2.5"), 1);
  assert.equal(readPage("12345678"), 1);
  assert.equal(readPage("999999"), 10_000);

  assert.equal(readChoice("listy", ["ostatnio", "listy"] as const, "ostatnio"), "listy");
  assert.equal(readChoice("hack", ["ostatnio", "listy"] as const, "ostatnio"), "ostatnio");
  assert.equal(readChoice(undefined, ["ostatnio"] as const, "ostatnio"), "ostatnio");

  assert.equal(readQuery("  Ania  "), "Ania");
  assert.equal(readQuery("x".repeat(150)).length, 100);
});

test("search ignores case and Polish marks, every word must be somewhere", () => {
  assert.equal(searchKey("Łódź ŻÓŁĆ"), "lodz zolc");
  assert.equal(matchesQuery(["Zofia Ł.", "zofia@example.com"], "zofia l"), true);
  assert.equal(matchesQuery(["Ania K.", "ania@example.com", "Dom Nowaków"], "ania nowakow"), true);
  assert.equal(matchesQuery(["Ania K.", "ania@example.com"], "ania nowak"), false);
  assert.equal(matchesQuery(["Ania K."], "  "), true);
  assert.equal(matchesQuery([null, undefined, "Kasia"], "kas"), true);
});

test("pages of 50: the last one is shorter, a page too far shows the last", () => {
  const rows = Array.from({ length: 120 }, (_, index) => index + 1);
  const third = pageOf(rows, 3);
  assert.deepEqual(
    { page: third.page, pages: third.pages, total: third.total, first: third.first, last: third.last },
    { page: 3, pages: 3, total: 120, first: 101, last: 120 },
  );
  assert.equal(third.rows.length, 20);
  assert.equal(pageOf(rows, 9).page, 3);

  const empty = pageOf([], 2);
  assert.deepEqual(
    { page: empty.page, pages: empty.pages, first: empty.first, last: empty.last },
    { page: 1, pages: 1, first: 0, last: 0 },
  );
  assert.equal(pageOf(rows, 1, 7).rows.length, 7);
});

test("links leave out empty values", () => {
  assert.equal(hrefWith("/admin/ludzie", { q: "", sort: null, plan: undefined }), "/admin/ludzie");
  assert.equal(
    hrefWith("/admin/ludzie", { q: "ania k", testowe: "1", strona: 2, wspolne: false }),
    "/admin/ludzie?q=ania+k&testowe=1&strona=2",
  );
});
