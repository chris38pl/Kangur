import assert from "node:assert/strict";
import test from "node:test";

import {
  assembleTextGroups,
  isMealTimeWish,
  productKey,
  type GroupRow,
} from "./textGroups.ts";

function product(id: string, name: string, category = "other"): GroupRow {
  return {
    proposalRowId: id,
    op: "create",
    targetItemId: null,
    clientId: null,
    name,
    amount: null,
    note: null,
    category,
    confidence: 0.95,
    reason: null,
  };
}

const dishNote = (title: string) => `na ${title.toLowerCase()}`;

test("productKey ignores case, diacritics and punctuation", () => {
  assert.equal(productKey("  Pomidorki   Koktajlowe! "), "pomidorki koktajlowe");
  assert.equal(productKey("Żółty ser"), "zolty ser");
  assert.equal(productKey("Masło"), "maslo");
});

test("the owner's sentence: products, a dish group and a vague wish as one row", () => {
  const result = assembleTextGroups({
    operations: [product("1", "Kiełbasa", "meat"), product("2", "Pomarańcze", "fruit")],
    dishes: [{ title: "Rosół", servings: null, alreadyHave: [], readyCategory: "frozen" }],
    dishIngredients: [
      {
        title: "Rosół",
        ingredients: [
          { name: "Kurczak cały", category: "meat" },
          { name: "Marchew", category: "vegetables" },
          { name: "Pietruszka korzeń", category: "vegetables" },
        ],
      },
    ],
    wishes: [{ text: "coś ciepłego na kolację", category: "other", products: [] }],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => [op.name, op.groupId ?? null, op.note ?? null]),
    [
      ["Kiełbasa", null, null],
      ["Pomarańcze", null, null],
      ["Coś ciepłego na kolację", null, null],
      ["Kurczak cały", "d1", "na rosół"],
      ["Marchew", "d1", "na rosół"],
      ["Pietruszka korzeń", "d1", "na rosół"],
    ],
  );
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0]!.kind, "dish");
  assert.equal(result.groups[0]!.title, "Rosół");
  assert.equal(result.groups[0]!.alternative.name, "Rosół");
  assert.equal(result.groups[0]!.alternative.proposalRowId, "d1-alt");
  assert.equal(result.groups[0]!.alternative.category, "frozen");
});

test("what is at home, on the list or typed as a product is not repeated", () => {
  const result = assembleTextGroups({
    operations: [product("1", "Mleko", "dairy")],
    dishes: [
      {
        title: "Spaghetti bolognese",
        servings: 4,
        alreadyHave: ["makaron"],
        readyCategory: "frozen",
      },
    ],
    dishIngredients: [
      {
        title: "Spaghetti bolognese",
        ingredients: [
          { name: "Makaron spaghetti", category: "pantry" },
          { name: "Mięso mielone wołowe", category: "meat" },
          { name: "mleko", category: "dairy" },
          { name: "Cebula", category: "vegetables" },
        ],
      },
    ],
    wishes: [],
    existingNames: ["Cebula"],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => op.name),
    ["Mleko", "Mięso mielone wołowe"],
  );
});

test("an ingredient of two dishes stays in the first group only", () => {
  const result = assembleTextGroups({
    operations: [],
    dishes: [
      { title: "Naleśniki", servings: null, alreadyHave: [], readyCategory: "frozen" },
      { title: "Omlet", servings: null, alreadyHave: [], readyCategory: "frozen" },
    ],
    dishIngredients: [
      { title: "Naleśniki", ingredients: [{ name: "Jajka", category: "dairy" }, { name: "Mąka", category: "pantry" }] },
      { title: "Omlet", ingredients: [{ name: "jajka", category: "dairy" }, { name: "Szczypiorek", category: "vegetables" }] },
    ],
    wishes: [],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => [op.name, op.groupId]),
    [
      ["Jajka", "d1"],
      ["Mąka", "d1"],
      ["Szczypiorek", "d2"],
    ],
  );
  assert.deepEqual(result.groups.map((g) => g.groupId), ["d1", "d2"]);
});

test("a dish without ingredients from the generator becomes one row", () => {
  const result = assembleTextGroups({
    operations: [],
    dishes: [{ title: "ciasto śliwkowe", servings: null, alreadyHave: [], readyCategory: "bakery" }],
    dishIngredients: null,
    wishes: [],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => [op.name, op.category, op.groupId]),
    [["Ciasto śliwkowe", "bakery", null]],
  );
  assert.equal(result.groups.length, 0);
});

test("a clear wish becomes a group of at most five products, a thin one a single row", () => {
  const result = assembleTextGroups({
    operations: [product("1", "Chleb", "bakery"), product("2", "Ketchup", "sauces")],
    dishes: [],
    dishIngredients: null,
    wishes: [
      {
        text: "Coś na grilla",
        category: "meat",
        products: [
          { name: "Karkówka", category: "meat" },
          { name: "Ketchup", category: "sauces" },
          { name: "Kiełbasa na grill", category: "meat" },
          { name: "Pieczarki", category: "vegetables" },
          { name: "Musztarda", category: "sauces" },
          { name: "Węgiel drzewny", category: "other" },
          { name: "Szaszłyki", category: "meat" },
        ],
      },
      {
        text: "coś słodkiego",
        category: "snacks",
        products: [{ name: "Czekolada", category: "snacks" }],
      },
    ],
    existingNames: [],
    dishNote,
  });

  const grill = result.operations.filter((op) => op.groupId === "w1");
  assert.deepEqual(
    grill.map((op) => op.name),
    ["Karkówka", "Kiełbasa na grill", "Pieczarki", "Musztarda", "Węgiel drzewny"],
  );
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0]!.kind, "wish");
  assert.equal(result.groups[0]!.alternative.name, "Coś na grilla");
  assert.ok(
    result.operations.some((op) => op.name === "Coś słodkiego" && !op.groupId),
  );
  assert.ok(!result.operations.some((op) => op.name === "Czekolada"));
});

test("a dish kept as a product and made-up ingredients next to a dish go", () => {
  const result = assembleTextGroups({
    operations: [
      product("1", "Kiełbasa", "meat"),
      product("2", "Składniki na rosół"),
      product("3", "Mięso mielone", "meat"),
      product("4", "Jajka", "dairy"),
    ],
    inputText: "może kiełbasę, 6 jajek i składniki na rosół",
    dishes: [{ title: "Rosół", servings: null, alreadyHave: [], readyCategory: "frozen" }],
    dishIngredients: [{ title: "Rosół", ingredients: [{ name: "Marchew", category: "vegetables" }] }],
    wishes: [],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => op.name),
    ["Kiełbasa", "Jajka", "Marchew"],
  );
});

test("typed products stay even when the model ties them to the dish", () => {
  // The owner's sentence on dev (3 XII): "Ser" and "Pomidor" came back with
  // the reason "składnik na pierogi" and were dropped as the dish again.
  const tied = "Produkt wymieniony jako składnik na pierogi";
  const result = assembleTextGroups({
    operations: [
      { ...product("1", "Ser", "dairy"), reason: tied },
      { ...product("2", "Pomidor", "vegetables"), reason: tied },
      {
        ...product("3", "Gazeta", "office"),
        reason: "Produkt wymieniony oddzielnie, nie jest składnikiem potrawy",
      },
      { ...product("4", "Składniki na pierogi"), note: "na pierogi" },
    ],
    inputText: "składniki na pierogi, ser, pomidory, gazeta",
    dishes: [{ title: "Pierogi", servings: null, alreadyHave: [], readyCategory: "frozen" }],
    dishIngredients: [
      {
        title: "Pierogi",
        ingredients: [
          { name: "Mąka pszenna", category: "pantry" },
          { name: "Twaróg", category: "dairy" },
        ],
      },
    ],
    wishes: [],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => [op.name, op.groupId ?? null]),
    [
      ["Ser", null],
      ["Pomidor", null],
      ["Gazeta", null],
      ["Mąka pszenna", "d1"],
      ["Twaróg", "d1"],
    ],
  );
});

test("a wish turned into a generic product with the wish in its note goes", () => {
  const drinks: GroupRow = { ...product("8", "Napoje", "drinks"), note: "coś do picia" };
  const result = assembleTextGroups({
    operations: [product("1", "Mleko", "dairy"), drinks],
    inputText: "mleko i coś do picia",
    dishes: [],
    dishIngredients: null,
    wishes: [
      {
        text: "Coś do picia",
        category: "drinks",
        products: [
          { name: "Woda mineralna", category: "drinks" },
          { name: "Sok pomarańczowy", category: "drinks" },
        ],
      },
    ],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => [op.name, op.groupId ?? null]),
    [
      ["Mleko", null],
      ["Woda mineralna", "w1"],
      ["Sok pomarańczowy", "w1"],
    ],
  );
});

test("without a dish, products the model renamed stay", () => {
  const result = assembleTextGroups({
    operations: [product("1", "Cola"), product("2", "Coś na grilla"), product("3", "Pomidory koktajlowe")],
    inputText: "coca-cola, pomidorki i coś na grilla",
    dishes: [],
    dishIngredients: null,
    wishes: [{ text: "Coś na grilla", category: "meat", products: [] }],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(
    result.operations.map((op) => op.name),
    ["Cola", "Pomidory koktajlowe", "Coś na grilla"],
  );
});

test("a wish about a meal stays one item even with suggested products", () => {
  assert.equal(isMealTimeWish("Coś ciepłego na kolację"), true);
  assert.equal(isMealTimeWish("Something for dinner"), true);
  assert.equal(isMealTimeWish("Что-нибудь на ужин"), true);
  assert.equal(isMealTimeWish("Coś na grilla"), false);
  assert.equal(isMealTimeWish("Coś słodkiego"), false);

  const result = assembleTextGroups({
    operations: [],
    dishes: [],
    dishIngredients: null,
    wishes: [
      {
        text: "Coś ciepłego na kolację",
        category: "other",
        products: [
          { name: "Pierogi", category: "frozen" },
          { name: "Zupa pomidorowa", category: "frozen" },
        ],
      },
    ],
    existingNames: [],
    dishNote,
  });

  assert.deepEqual(result.operations.map((op) => op.name), ["Coś ciepłego na kolację"]);
  assert.equal(result.groups.length, 0);
});

test("row ids are unique across products, groups and alternatives", () => {
  const result = assembleTextGroups({
    operations: [product("1", "Mleko")],
    dishes: [{ title: "Rosół", servings: null, alreadyHave: [], readyCategory: "frozen" }],
    dishIngredients: [{ title: "Rosół", ingredients: [{ name: "Marchew", category: "vegetables" }] }],
    wishes: [
      { text: "Coś na grilla", category: "meat", products: [{ name: "Karkówka", category: "meat" }, { name: "Pieczarki", category: "vegetables" }] },
      { text: "Coś dobrego", category: "other", products: [] },
    ],
    existingNames: [],
    dishNote,
  });

  const ids = [
    ...result.operations.map((op) => op.proposalRowId),
    ...result.groups.map((g) => g.alternative.proposalRowId),
  ];
  assert.equal(new Set(ids).size, ids.length);
});
