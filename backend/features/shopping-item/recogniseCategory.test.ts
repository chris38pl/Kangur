import assert from "node:assert/strict";
import test from "node:test";

import { APP_LOCALE_IDS } from "@shared/locales";
import { CATALOG_PRODUCTS, resolveCatalogLabel } from "@shared/product-catalog";

import { recogniseCategory, recogniseMissingCategories } from "./recogniseCategory";

test("a typed name gets the same category as the suggestion a person could tap", () => {
  const wrong: string[] = [];
  for (const locale of APP_LOCALE_IDS) {
    for (const product of CATALOG_PRODUCTS) {
      for (const name of [resolveCatalogLabel(product, locale), ...(product.aliases?.[locale] ?? [])]) {
        for (const typed of [name, name.toLowerCase(), `${name} 2`, `2x ${name}`, `${name} 500 g`]) {
          const got = recogniseCategory(typed, locale);
          if (got !== product.category) wrong.push(`${locale} ${typed}: ${got}, should be ${product.category}`);
        }
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test("Polish products are found on a phone in another language", () => {
  assert.equal(recogniseCategory("świeży chleb z masłem", "de"), "bakery");
  assert.equal(recogniseCategory("jogurt naturalny", "en"), "dairy");
  assert.equal(recogniseCategory("jajka", "uk"), "dairy");
  // An account without a language yet.
  assert.equal(recogniseCategory("mleko", null), "dairy");
});

test("products the site keeps quiet about", () => {
  assert.equal(recogniseCategory("tusz do drukarki", "pl"), "electronics");
  assert.equal(recogniseCategory("papier do drukarki 2x", "pl"), "office");
});

test("one word, two languages", () => {
  assert.equal(recogniseCategory("pasta", "pl"), "cosmetics");
  assert.equal(recogniseCategory("pasta", "en"), "pantry");
  assert.equal(recogniseCategory("latte", "pl"), "drinks");
  assert.equal(recogniseCategory("latte", "it"), "dairy");
  // A saw and baking soda in Polish, a battery and a drink elsewhere.
  assert.equal(recogniseCategory("pila", "pl"), "diy");
  assert.equal(recogniseCategory("pila", "es"), null);
  assert.equal(recogniseCategory("Soda", "pl"), "pantry");
  assert.equal(recogniseCategory("Soda", "en"), null);
});

test("products of older lists get a category only when they have none", () => {
  const items = [
    { name: "Musztarda francuska", category: "other", reason: null },
    { name: "Mleko", category: "baby", reason: null },
    { name: "Wihajster", category: "other", reason: null },
  ];
  assert.deepEqual(
    recogniseMissingCategories(items, "pl").map((item) => item.category),
    ["sauces", "baby", "other"],
  );
});

test("an unknown name stays unknown, in every language", () => {
  for (const locale of APP_LOCALE_IDS) {
    for (const name of ["asdf", "12", "-", "x 2", "🎁", "fajki", "wihajster do odkurzacza"]) {
      assert.equal(recogniseCategory(name, locale), null, `${locale} ${name}`);
    }
  }
  // Only a full name counts outside Polish, so half of it does not decide.
  assert.equal(recogniseCategory("bread and butter", "en"), null);
});
