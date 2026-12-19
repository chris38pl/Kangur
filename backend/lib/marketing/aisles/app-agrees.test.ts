import assert from "node:assert/strict";
import test from "node:test";

import { buildAisleWords } from "@/lib/marketing/aisles/dictionary";
import { buildAisleIndex, findAisle } from "@/lib/marketing/aisles/recognise";
import { applyCategoryCorrection } from "@shared/category-corrections";
import { CATALOG_PRODUCTS } from "@shared/product-catalog";

const index = buildAisleIndex(buildAisleWords());

const POLISH_OILS = [
  "Olej",
  "Oliwa",
  "Oliwa z oliwek",
  "Olej roślinny",
  "Olej rzepakowy",
  "Olej słonecznikowy",
  "Olej lniany",
  "Olej kokosowy",
];

test("oil is in the pantry in the catalogue, after AI and on the site", () => {
  for (const slug of ["olive_oil", "cooking_oil"]) {
    const product = CATALOG_PRODUCTS.find((entry) => entry.slug === slug);
    assert.equal(product?.category, "pantry", slug);
  }
  for (const name of POLISH_OILS) {
    for (const aiCategory of ["other", "sauces", "pantry"]) {
      const corrected = applyCategoryCorrection(name, aiCategory);
      assert.equal(corrected.category, "pantry", `${name} (${aiCategory})`);
      assert.equal(corrected.corrected, aiCategory !== "pantry", `${name} (${aiCategory})`);
    }
    assert.equal(findAisle(index, name), "pantry", name);
  }
});

test("words that only look like oil keep the AI's aisle", () => {
  for (const [name, aiCategory] of [
    ["Olejek waniliowy", "spices"],
    ["Olejek do kąpieli", "cosmetics"],
    ["Olej silnikowy", "other"],
    ["Oliwki czarne", "vegetables"],
  ] as const) {
    const corrected = applyCategoryCorrection(name, aiCategory);
    assert.equal(corrected.category, aiCategory, name);
    assert.equal(corrected.correctionRule, null, name);
  }
});

test("the site puts every product of the catalogue in the catalogue's aisle", () => {
  for (const product of CATALOG_PRODUCTS) {
    assert.equal(findAisle(index, product.labels.pl), product.category, product.labels.pl);
  }
});
