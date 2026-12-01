import assert from "node:assert/strict";
import test from "node:test";

import { appListLink, appSchemeForHost, showOpenInKangur } from "@/lib/marketing/list-link";
import { kangurParts } from "@/lib/marketing/lists/parts";

import {
  LIST_LINK_MAX_ITEMS,
  packListLink,
  unpackListLink,
} from "../../../shared/list-link.ts";

const christmas = {
  title: "Wigilia, do 13 grudnia",
  locale: "pl",
  items: [
    { name: "Mąka pszenna", amount: "1,5 kg", note: null, category: "pantry" },
    { name: "Śledzie w oleju", amount: "4 szt.", note: "po kaszubsku", category: "fish" },
    { name: "Grzyby suszone", amount: null, note: null, category: null },
  ],
};

test("a list goes through the link unchanged, Polish letters too", () => {
  const hash = packListLink(christmas);
  assert.match(hash, /^#l=[A-Za-z0-9_-]+$/);
  assert.deepEqual(unpackListLink(`kangur://lista${hash}`), christmas);
  assert.deepEqual(unpackListLink(hash), christmas);
});

test("the end of the link is short enough for a long Christmas list", () => {
  const items = Array.from({ length: 40 }, (_, i) => ({
    name: `Produkt świąteczny ${i + 1}`,
    amount: "2 szt.",
    note: null,
    category: "vegetables",
  }));
  const hash = packListLink({ title: "Wigilia", locale: "pl", items });
  assert.ok(hash.length < 3000, `got ${hash.length}`);
});

test("broken, foreign or empty links are no list", () => {
  assert.equal(unpackListLink("kangur://lista"), null);
  assert.equal(unpackListLink("#l=%%%"), null);
  assert.equal(unpackListLink("#l=e30"), null); // {}
  assert.equal(
    unpackListLink(packListLink({ title: "Pusta", locale: "pl", items: [] })),
    null,
  );
  assert.equal(
    unpackListLink(packListLink({ title: "   ", locale: "pl", items: christmas.items })),
    null,
  );
});

test("whitespace is tidied and long texts are cut", () => {
  const list = unpackListLink(
    packListLink({
      title: `  ${"Bardzo długi tytuł ".repeat(10)} `,
      locale: "PL",
      items: [{ name: "  Masło \n extra ", amount: "  ", note: "x".repeat(500), category: null }],
    }),
  );
  assert.ok(list);
  assert.equal(list.title.length, 64);
  assert.equal(list.locale, "pl");
  assert.deepEqual(list.items[0], { name: "Masło extra", amount: null, note: "x".repeat(200), category: null });
});

test("the store app on the real site, Kangur TEST everywhere else", () => {
  assert.equal(appSchemeForHost("www.getkangur.com"), "kangur");
  assert.equal(appSchemeForHost("getkangur.com"), "kangur");
  assert.equal(appSchemeForHost("staging.getkangur.com"), "kangur-test");
  assert.equal(appSchemeForHost("kangur-git-x.vercel.app"), "kangur-test");
  assert.equal(appSchemeForHost("localhost:3000"), "kangur-test");
});

test("the button waits on production until the stores have 1.0.10", () => {
  assert.equal(showOpenInKangur({ VERCEL_ENV: "production", APP_LATEST_VERSION: "1.0.9" }), false);
  assert.equal(showOpenInKangur({ VERCEL_ENV: "production" }), false);
  assert.equal(showOpenInKangur({ VERCEL_ENV: "production", APP_LATEST_VERSION: "nie wiem" }), false);
  assert.equal(showOpenInKangur({ VERCEL_ENV: "production", APP_LATEST_VERSION: "1.0.10" }), true);
  assert.equal(showOpenInKangur({ VERCEL_ENV: "production", APP_LATEST_VERSION: " 1.1.0 " }), true);
  assert.equal(showOpenInKangur({ VERCEL_ENV: "preview", APP_LATEST_VERSION: "1.0.9" }), true);
  assert.equal(showOpenInKangur({}), true);
});

test("a part of a tool becomes a link the app reads back", () => {
  const [part] = kangurParts("Wigilia", [
    { name: "Mąka pszenna", quantity: "1,5 kg", aisle: "pantry" },
    { name: "Karp", quantity: "2 szt.", note: "żywy", aisle: "fish" },
    { name: "mąka pszenna", quantity: "0,5 kg", aisle: "pantry" },
  ]);
  const link = appListLink("www.getkangur.com", part!);
  assert.match(link, /^kangur:\/\/lista#l=/);
  assert.deepEqual(unpackListLink(link), {
    title: "Wigilia",
    locale: "pl",
    items: [
      { name: "Mąka pszenna", amount: "1,5 kg + 0,5 kg", note: null, category: "pantry" },
      { name: "Karp", amount: "2 szt.", note: "żywy", category: "fish" },
    ],
  });
});

test("at most the item limit comes out of a link", () => {
  const items = Array.from({ length: LIST_LINK_MAX_ITEMS + 30 }, (_, i) => ({
    name: `P${i}`,
    amount: null,
    note: null,
    category: null,
  }));
  const list = unpackListLink(packListLink({ title: "Dużo", locale: "pl", items }));
  assert.equal(list?.items.length, LIST_LINK_MAX_ITEMS);
});
