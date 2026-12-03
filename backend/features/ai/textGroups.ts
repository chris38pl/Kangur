/**
 * Text import with groups (app 1.0.10+): the model splits the input into
 * products (operations), dishes and wishes. This file turns dishes and wishes
 * into groups of rows the app shows on the review screen, each with one
 * alternative row that replaces the whole group.
 *
 * Pure: no model call, no database. Relative imports only, so the unit test
 * runs with node --experimental-strip-types.
 */

export type GroupRow = {
  proposalRowId: string;
  op: "create" | "merge" | "update" | "ignore";
  targetItemId?: string | null;
  clientId?: string | null;
  name: string;
  amount?: string | null;
  note?: string | null;
  category: string;
  confidence: number;
  reason?: string | null;
  groupId?: string | null;
};

export type DishRequest = {
  /** Dish as the user meant it, in the output language: "Rosół". */
  title: string;
  servings: number | null;
  /** Ingredients the user says are at home: "makaron". */
  alreadyHave: string[];
  /** Aisle of the ready-made dish, for "Zamień na danie". */
  readyCategory: string;
};

export type WishRequest = {
  /** The wish as one short item: "Coś na grilla". */
  text: string;
  category: string;
  /** Typical products for a clear wish; empty when too vague to guess. */
  products: { name: string; category: string }[];
};

/** Ingredients for one dish, in the order of the dishes asked for. */
export type DishIngredients = {
  title: string;
  ingredients: {
    name: string;
    amount?: string | null;
    note?: string | null;
    category: string;
  }[];
};

export type AssembledGroup = {
  groupId: string;
  kind: "dish" | "wish";
  title: string;
  alternative: GroupRow;
};

/** A wish needs at least this many products to become a group. */
export const MIN_WISH_PRODUCTS = 2;
/** At most this many suggested products per wish. */
export const MAX_WISH_PRODUCTS = 5;

/** Lower case, no diacritics, no punctuation: "Pomidorki Koktajlowe!" -> "pomidorki koktajlowe". */
export function productKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "makaron" is at home, so "Makaron spaghetti" goes too: every word of what is at home is in the name. */
function coveredByHome(name: string, home: string[][]): boolean {
  const words = new Set(productKey(name).split(" "));
  return home.some(
    (homeWords) =>
      homeWords.length > 0 && homeWords.every((word) => words.has(word)),
  );
}

function capitalize(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (!trimmed) return trimmed;
  const chars = Array.from(trimmed);
  chars[0] = chars[0]!.toLocaleUpperCase();
  return chars.join("");
}

function joinNotes(...notes: (string | null | undefined)[]): string | null {
  const kept = notes
    .map((note) => note?.trim())
    .filter((note): note is string => Boolean(note));
  return kept.length > 0 ? kept.join("; ") : null;
}

function createRow(input: {
  proposalRowId: string;
  name: string;
  amount?: string | null;
  note?: string | null;
  category: string;
  confidence: number;
  groupId: string | null;
}): GroupRow {
  return {
    proposalRowId: input.proposalRowId,
    op: "create",
    targetItemId: null,
    clientId: null,
    name: capitalize(input.name),
    amount: input.amount?.trim() || null,
    note: input.note ?? null,
    category: input.category,
    confidence: input.confidence,
    reason: null,
    groupId: input.groupId,
  };
}

/**
 * Products stay as the model wrote them. Each dish becomes a group of its
 * ingredients (without what is at home, what is already on the list or typed
 * as a product, or what an earlier group already has). Each clear wish becomes
 * a group of suggested products; a vague wish becomes one plain row.
 * A dish without ingredients from the generator also becomes one plain row,
 * so nothing the user typed is lost.
 */
/**
 * A wish about a meal ("coś ciepłego na kolację") fits too many dishes, so it
 * stays one item even when the model suggests products. Word starts in the
 * ten app languages, matched after productKey (no diacritics, ł -> l).
 */
const MEAL_TIME_WORDS = [
  "kolacj", "obiad", "sniadani", "lunch", "drugie sniad",
  "dinner", "supper", "breakfast", "brunch",
  "abendessen", "abendbrot", "mittag", "fruhstuck",
  "diner", "dejeuner", "souper", "petit dej",
  "cena", "almuerzo", "desayuno", "comida",
  "pranzo", "colazione",
  "vecere", "obed", "snidan",
  "ужин", "обед", "завтрак", "полдник",
  "вечеря", "вечері", "обід", "сніданок",
  "вячэр", "абед", "сняданак",
];

export function isMealTimeWish(text: string): boolean {
  const words = productKey(text).split(" ");
  return words.some((word) =>
    MEAL_TIME_WORDS.some((start) =>
      start.includes(" ")
        ? productKey(text).includes(start)
        : word.startsWith(start),
    ),
  );
}

/** Every word of `inner` appears, in order, as whole words in `outer`. */
function containsWords(outer: string, inner: string): boolean {
  if (!inner) return false;
  return ` ${outer} `.includes(` ${inner} `);
}

/**
 * The model sometimes keeps a dish or wish as a product ("Składniki na
 * rosół", "Coś na grilla") or lists a dish's ingredients itself next to the
 * dish. Such rows go: a dish is a group, and with a dish in the input a
 * product must come from the user's own words (same first three letters of
 * some word, so "kiełbasę" still gives "Kiełbasa").
 */
export function dropDuplicatedRows(input: {
  operations: GroupRow[];
  dishTitles: string[];
  wishTexts: string[];
  inputText: string | null;
}): GroupRow[] {
  const groupKeys = [...input.dishTitles, ...input.wishTexts]
    .map(productKey)
    .filter(Boolean);
  const inputStems = new Set(
    productKey(input.inputText ?? "")
      .split(" ")
      .filter((word) => word.length >= 3)
      .map((word) => word.slice(0, 3)),
  );
  const checkGrounding = input.dishTitles.length > 0 && inputStems.size > 0;

  return input.operations.filter((op) => {
    if (op.op !== "create") return true;
    const key = productKey(op.name);
    // The dish or wish itself kept as a product ("Składniki na rosół").
    if (groupKeys.some((groupKey) => containsWords(key, groupKey))) return false;
    const grounded = key
      .split(" ")
      .filter((word) => word.length >= 3)
      .some((word) => inputStems.has(word.slice(0, 3)));
    // "Napoje" with the note "coś do picia" is the wish again under another
    // name. Only for rows the user did not type: next to "ser" typed by the
    // user the model also wrote "składnik na pierogi", and "Ser" was lost
    // (owner, 3 XII).
    const comments = [productKey(op.note ?? ""), productKey(op.reason ?? "")];
    if (
      !grounded &&
      groupKeys.some((groupKey) =>
        comments.some((text) => containsWords(text, groupKey)),
      )
    ) {
      return false;
    }
    if (!checkGrounding) return true;
    return grounded;
  });
}

export function assembleTextGroups(input: {
  operations: GroupRow[];
  /** What the user typed; used to drop products the model made up next to a dish. */
  inputText?: string | null;
  dishes: DishRequest[];
  /** Same order as `dishes`; null when no dish was asked for. */
  dishIngredients: DishIngredients[] | null;
  wishes: WishRequest[];
  /** Names of the active items on the list. */
  existingNames: string[];
  /** "na rosół" for an ingredient of this dish. */
  dishNote: (title: string) => string | null;
}): { operations: GroupRow[]; groups: AssembledGroup[] } {
  const operations = dropDuplicatedRows({
    operations: input.operations,
    dishTitles: input.dishes.map((dish) => dish.title),
    wishTexts: input.wishes.map((wish) => wish.text),
    inputText: input.inputText ?? null,
  });

  const taken = new Set<string>();
  for (const name of input.existingNames) taken.add(productKey(name));
  for (const op of operations) {
    if (op.op !== "ignore") taken.add(productKey(op.name));
  }

  const loose: GroupRow[] = [...operations];
  const groupRows: GroupRow[] = [];
  const groups: AssembledGroup[] = [];
  let looseIndex = 0;
  const nextLooseId = () => `x${++looseIndex}`;

  const addLoose = (name: string, category: string) => {
    const key = productKey(name);
    if (!key || taken.has(key)) return;
    taken.add(key);
    loose.push(
      createRow({
        proposalRowId: nextLooseId(),
        name,
        category,
        confidence: 0.8,
        groupId: null,
      }),
    );
  };

  input.dishes.forEach((dish, index) => {
    const groupId = `d${index + 1}`;
    const generated = input.dishIngredients?.[index];
    const title = capitalize(generated?.title?.trim() || dish.title);
    const home = dish.alreadyHave
      .map((name) => productKey(name).split(" ").filter(Boolean))
      .filter((words) => words.length > 0);

    const rows: GroupRow[] = [];
    for (const ingredient of generated?.ingredients ?? []) {
      const key = productKey(ingredient.name);
      if (!key || taken.has(key) || coveredByHome(ingredient.name, home)) {
        continue;
      }
      taken.add(key);
      rows.push(
        createRow({
          proposalRowId: `${groupId}-${rows.length + 1}`,
          name: ingredient.name,
          amount: ingredient.amount,
          note: joinNotes(ingredient.note, input.dishNote(title)),
          category: ingredient.category,
          confidence: 0.9,
          groupId,
        }),
      );
    }

    if (rows.length === 0) {
      addLoose(title, dish.readyCategory);
      return;
    }

    groupRows.push(...rows);
    groups.push({
      groupId,
      kind: "dish",
      title,
      alternative: createRow({
        proposalRowId: `${groupId}-alt`,
        name: title,
        category: dish.readyCategory,
        confidence: 0.8,
        groupId,
      }),
    });
  });

  input.wishes.forEach((wish, index) => {
    const groupId = `w${index + 1}`;
    const title = capitalize(wish.text);
    if (!title) return;

    const rows: GroupRow[] = [];
    const products = isMealTimeWish(wish.text) ? [] : wish.products;
    for (const product of products) {
      if (rows.length >= MAX_WISH_PRODUCTS) break;
      const key = productKey(product.name);
      if (!key || taken.has(key)) continue;
      taken.add(key);
      rows.push(
        createRow({
          proposalRowId: `${groupId}-${rows.length + 1}`,
          name: product.name,
          category: product.category,
          confidence: 0.7,
          groupId,
        }),
      );
    }

    if (rows.length < MIN_WISH_PRODUCTS) {
      for (const row of rows) taken.delete(productKey(row.name));
      addLoose(title, wish.category);
      return;
    }

    groupRows.push(...rows);
    groups.push({
      groupId,
      kind: "wish",
      title,
      alternative: createRow({
        proposalRowId: `${groupId}-alt`,
        name: title,
        category: wish.category,
        confidence: 0.7,
        groupId,
      }),
    });
  });

  return { operations: [...loose, ...groupRows], groups };
}
