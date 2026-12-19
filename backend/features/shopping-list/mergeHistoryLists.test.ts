import assert from "node:assert/strict";
import test from "node:test";

import { applyCatalogMatchToSuggestItems } from "@/features/ai/applyCatalogMatch";

import { mergeHistoryLists, type HistorySourceList } from "./mergeHistoryLists";

const list = (day: number, name: string, category: string): HistorySourceList => ({
  id: `list-${day}`,
  name: `Lista ${day}`,
  updatedAt: new Date(Date.UTC(2026, 11, day)).toISOString(),
  recencyWeight: day,
  preferredForAi: false,
  items: [{ name, amount: null, note: null, category, normalizedName: name.toLowerCase() }],
});

const categoryOf = (lists: HistorySourceList[]) => mergeHistoryLists(lists, "pl").items[0]?.category;

test("Inne on the latest list does not erase the category the home knows", () => {
  assert.equal(categoryOf([list(1, "Musztarda francuska", "sauces"), list(8, "Musztarda francuska", "other")]), "sauces");
  assert.equal(categoryOf([list(1, "Wihajster", "other"), list(8, "Wihajster", "other")]), "other");
});

test("of two real categories the latest one wins", () => {
  assert.equal(categoryOf([list(1, "Sól", "spices"), list(8, "Sól", "pantry")]), "pantry");
  assert.equal(
    categoryOf([list(1, "Sól", "spices"), list(8, "Sól", "pantry"), list(15, "Sól", "other")]),
    "pantry",
  );
});

test("a Polish toothpaste does not turn into Italian pasta", () => {
  const items = [{ name: "Pasta", amount: null, note: null, category: "cosmetics" as const, reason: null }];
  assert.deepEqual(
    applyCatalogMatchToSuggestItems(items, "pl").map(({ name, category }) => ({ name, category })),
    [{ name: "Pasta", category: "cosmetics" }],
  );
});
