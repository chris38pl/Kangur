import { applyCategoryCorrection } from "@shared/category-corrections";
import { isAppLocale } from "@shared/locales";
import { matchCatalogProduct } from "@shared/product-catalog";
import type { ShoppingCategory } from "@shared/shopping-categories";

import { buildAisleWords, type AisleWord } from "@/lib/marketing/aisles/dictionary";
import { buildAisleIndex, findAisle, findExactAisle, type AisleIndex } from "@/lib/marketing/aisles/recognise";

/** Products the site never mentions (lib/marketing/no-printing.ts), but people do buy them. */
const APP_ONLY: readonly AisleWord[] = [
  ["drukarka", "electronics"],
  ["tusz do drukarki", "electronics"],
  ["papier do drukarki", "office"],
];

let polishIndex: AisleIndex | null = null;
const polish = () => (polishIndex ??= buildAisleIndex([...buildAisleWords(), ...APP_ONLY]));

/** Something else on a phone in another language: a battery, a fizzy drink, a biscuit, a lotion. */
const FALSE_FRIENDS: ReadonlySet<string> = new Set(["pila", "soda", "keks", "toner"]);

/** Letters no other language of the app has. */
const POLISH_LETTERS = /[ąćęłńśźż]/iu;

/** "milk 2 l", "2x eggs", "молоко 2 шт": the amount is not a part of the name. */
const AMOUNT =
  /(?:^|\s)(?:x\s?)?\d+(?:[.,]\d+)?\s?(?:x|%|kg|g|gr|dag|dkg|l|ml|cl|szt|op|pcs?|packs?|stk|ks|шт|кг|г|л|мл|уп)?\.?(?=\s|$)/giu;

/**
 * The category of a product from the name somebody typed, or null when the name does not say
 * enough. The app sends every typed product as "other", so without this it lands in "Inne".
 *
 * Polish names go through the same dictionary as the aisle tool on the site. In other
 * languages only a full name from the product catalogue counts.
 */
export function recogniseCategory(
  rawName: string,
  locale: string | null | undefined,
): ShoppingCategory | null {
  const name = rawName.trim().replace(/\s+/g, " ");
  const bare = name.replace(AMOUNT, " ").trim().replace(/\s+/g, " ");

  if (locale === "pl" || POLISH_LETTERS.test(name)) {
    const aisle = findAisle(polish(), name);
    if (aisle) return known(aisle);
  }
  for (const candidate of new Set([name, bare])) {
    if (!candidate) continue;
    const product = matchCatalogProduct(candidate, isAppLocale(locale) ? locale : "pl");
    if (product) return product.category;
    const { category, correctionRule } = applyCategoryCorrection(candidate, "other");
    if (correctionRule) return category;
    // Polish without Polish letters, on a phone set to another language.
    const aisle = FALSE_FRIENDS.has(candidate.toLowerCase()) ? null : findExactAisle(polish(), candidate);
    if (aisle) return known(aisle);
  }
  return null;
}

/** Products of older lists that are still in "Inne" get a category from their name. */
export function recogniseMissingCategories<T extends { name: string; category: string }>(
  items: T[],
  locale: string,
): T[] {
  return items.map((item) =>
    item.category === "other"
      ? { ...item, category: recogniseCategory(item.name, locale) ?? item.category }
      : item,
  );
}

const known = (aisle: ShoppingCategory) => (aisle === "other" ? null : aisle);
