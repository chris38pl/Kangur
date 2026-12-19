import { AISLE_LABELS } from "@/lib/marketing/aisles/labels";
import { findAisle, lower, type AisleIndex } from "@/lib/marketing/aisles/recognise";
import { SHOPPING_CATEGORIES, type ShoppingCategory } from "@shared/shopping-categories";

/**
 * Splits a pasted shopping list into products and finds the aisle of each one (recognise.ts).
 * Runs in the browser, with no AI and no request.
 */

export type SortedItem = {
  id: string;
  name: string;
  quantity: string | null;
  aisle: ShoppingCategory;
  /** False when no word was recognised and the product went to "Inne". */
  recognised: boolean;
};

export type AisleGroup = { aisle: ShoppingCategory; items: SortedItem[] };

const UNIT =
  "x|szt\\.?|sztuk[ai]?|sztuki|kg|kilo(?:gram(?:y|ów)?)?|dag|dkg|deko|gr|g|gram(?:y|ów)?|l|litr(?:y|ów|a)?|ml|" +
  "op\\.?|opak\\.?|opakowani[ae]|opakowań|pacz(?:ka|ki|kę|ek)|pusz(?:ka|ki|kę|ek)|butel(?:ka|ki|kę|ek)|" +
  "słoik(?:i|ów)?|kost(?:ka|ki|kę|ek)|główk(?:a|i|ę)|główek|pęcz(?:ek|ki|ków)|torebk(?:a|i|ę)|torebek|" +
  "zgrzewk(?:a|i|ę)|zgrzewek|karton(?:y|ów)?|bochen(?:ek|ki|ków)|rolk(?:a|i|ę)|rolek|ząb(?:ek|ki|ków)|" +
  "tackę|tack(?:a|i)|tacek|woreczek|woreczki|kubk(?:i|ów)|kubek|plast(?:er|ry|rów)";
/** Also a multi-pack: "6x1,5 l". */
const NUMBER = "(?:\\d+\\s*x\\s*)?\\d+(?:[.,]\\d+)?(?:\\s*-\\s*\\d+)?|pół|półtora";
const QUANTITY_ONLY = new RegExp(`^(?:x\\s*)?(?:${NUMBER})\\s*(?:${UNIT})?$`, "iu");
const QUANTITY_FIRST = new RegExp(`^(?:x\\s*)?(${NUMBER})\\s*(${UNIT})?(?=\\s|$)\\s*(.+)$`, "iu");
const QUANTITY_LAST = new RegExp(`^(.+?)[\\s:,-]+(?:x\\s*)?((?:${NUMBER})\\s*(?:${UNIT})?|x\\s*\\d+)$`, "iu");
const UNIT_FIRST = new RegExp(
  `^((?:pacz|pusz|butel|kost|torebk|zgrzewk|rolk|główk)(?:a|kę|ka|ę|ki)?|słoik|karton|bochenek|pęczek|kubek|woreczek)\\s+(.+)$`,
  "iu",
);

/** "Chleb 1,5 kg (krojony)": the amount is not at the very end. */
const NOTE = /^(.*\S)\s+(\([^()]+\))$/u;

function parseQuantity(raw: string): { name: string; quantity: string | null } {
  const noted = NOTE.exec(raw);
  if (noted) {
    const { name, quantity } = parseQuantity(noted[1]);
    if (quantity) return { name, quantity: `${quantity} ${noted[2]}` };
  }
  const first = QUANTITY_FIRST.exec(raw);
  if (first?.[3]) {
    const unit = first[2] && !/^x$/i.test(first[2]) ? ` ${first[2]}` : "";
    return { name: first[3], quantity: `${first[1]}${unit}` };
  }
  const last = QUANTITY_LAST.exec(raw);
  if (last) {
    const quantity = last[2].replace(/^x\s*/i, "").replace(/\s*x$/i, "").trim();
    return { name: last[1], quantity };
  }
  const unit = UNIT_FIRST.exec(raw);
  if (unit) return { name: unit[2], quantity: `1 ${lower(unit[1])}` };
  return { name: raw, quantity: null };
}

const NUMBER_FIRST = new RegExp(`^(?:x\\s*)?(${NUMBER})\\s+(.+)$`, "iu");

/** "2 kostki rosołowe" are two of a product, not two cubes of "rosołowe". */
function parseProduct(raw: string, index: AisleIndex): { name: string; quantity: string | null } {
  const noted = NOTE.exec(raw);
  const body = noted ? noted[1] : raw;
  const note = noted ? ` ${noted[2]}` : "";
  if (index.exact.has(lower(body))) return { name: body + note, quantity: null };
  const counted = NUMBER_FIRST.exec(body);
  if (counted && index.exact.has(lower(counted[2]))) {
    return { name: counted[2], quantity: counted[1] + note };
  }
  return parseQuantity(raw);
}

/** "aaa i jeszcze jakieś chipsy" → "chipsy". */
const LEADING_FILLER =
  /^(?:(?:a+|no|to|i|oraz|też|tez|jeszcze|może|moze|aha|ej|hej|o+|aaa+i?|weź|wez|kup|kupisz|proszę|prosze|najlepiej|plus|jakieś|jakies|jakiś|jakis|jakąś|trochę|troche)[\s,:-]+)+/iu;

/** What people say around a list. "Hej" is not for sale. */
const SMALL_TALK: ReadonlySet<string> = new Set([
  "hej", "hejka", "cześć", "czesc", "siema", "kochanie", "skarbie", "misiu", "misiaczku", "mamo", "tato",
  "kup", "kupisz", "weź", "wez", "proszę", "prosze", "dzięki", "dzieki", "dziękuję", "dziekuje", "z góry dzięki",
  "ok", "okej", "no", "aha", "i", "oraz", "pa", "buziaki", "buziaczki", "całusy", "tyle", "to tyle", "to wszystko",
]);

/** Emoji with everything that travels with them: skin tones, joiners, keycaps. */
const EMOJI = /[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}\uFE0E\uFE0F\u200B-\u200D\u2060]/gu;
/** ":)", ";-)", ":*", "<3", "xD". A list that comes in a message usually ends with one. */
const SMILEY = /(^|\s)(?:[:;=]['’-]?[)(DPpOo3*/|\\]+|<3|\^_?\^|x+d+)(?=\s|$)/giu;
/** Nobody writes a product longer than this, and a pasted page must not freeze a phone. */
const LONGEST = 160;

function clean(part: string): string {
  return part
    .slice(0, LONGEST)
    .replace(EMOJI, "")
    .replace(SMILEY, "$1")
    .replace(/^[\s\-*•·–—>→+.✓✔☐☑□▪▢◦○●❑❏]+/u, "")
    .replace(/^\[[ xX]?\]\s*/, "")
    // "1. mleko", "1. 2 mleka", but not "1.5 l wody".
    .replace(/^\d{1,2}[.)](?:\s*(?=\p{L})|\s+(?=\p{N}))/u, "")
    .replace(/[!?.;:\s–—-]{1,40}$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The dot of "szt." goes away with the other punctuation at the end of a line. */
const tidyQuantity = (quantity: string) => quantity.replace(/(szt|opak|op)(?=$| \()/u, "$1.");

function capitalise(name: string): string {
  return name ? name[0].toLocaleUpperCase("pl") + name.slice(1) : name;
}

/** "- mleko", "-mleko", "[ ] mleko", "☐ mleko", "1. mleko". */
const BULLET =
  /^\s*(?:[-*•·–—→+]\s*(?=[^\s\-*•·–—→+])|\[[ xX]?\]\s*(?=\S)|[✓✔☐☑□▪▢◦○●❑❏]\uFE0F?\s*(?=\S)|\d{1,2}[.)]\s+(?=[\p{L}\p{N}]))/u;
/** "[18:02, 25.11.2026] Ola: " and "25.11.2026, 18:02 - Ola: ", when messages are copied together. */
const CHAT_PREFIX =
  /^\s*(?:\[[^\]\n]*\d{1,2}:\d{2}[^\]\n]*\]|\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s*[-–—])\s*[^:\n]{1,40}:\s*/u;
const AISLE_NAMES: ReadonlySet<string> = new Set(Object.values(AISLE_LABELS).map(lower));
/** First line of a list copied from our own tools. */
const OWN_TITLE =
  /^lista zakupów(?: na (?:tydzień|wigilię i święta \d{4}|cztery dni bez sklepu), \d+ (?:osoba|osoby|osób))?$/iu;
/** A line that only says that a list follows. */
const PLAIN_TITLE = /^(?:lista|zakupy|do kupienia|kupić|kup|sklep)$/iu;

/**
 * Drops what is not a product in a list that was copied as a list: a title right above a
 * bullet (in capitals, with a colon, or the name of an aisle), and the name of the whole list.
 * Somebody else's title stays: one row too many is better than a product too few.
 */
function withoutHeadings(lines: readonly string[], known: (raw: string) => boolean): string[] {
  const filled = lines.filter((line) => line.trim());
  const heading = filled.map((line, i) => {
    const bare = line.trim();
    if (BULLET.test(line) || !/\p{L}/u.test(bare)) return false;
    const name = bare.replace(/\s*:$/u, "");
    if (OWN_TITLE.test(name) || PLAIN_TITLE.test(name)) return true;
    const above = BULLET.test(filled[i + 1] ?? "");
    // "Na sobotę:" is a title wherever it stands, "Nabiał" only right above a bullet.
    if (name !== bare && !/[,;]/u.test(name) && (above || AISLE_NAMES.has(lower(name)) || !known(name))) return true;
    if (!above) return false;
    return AISLE_NAMES.has(lower(name)) || (bare === bare.toLocaleUpperCase("pl") && !known(bare));
  });
  return filled.filter((_, i) => !heading[i]);
}

/** A comma that separates nothing, kept out of the way while the list is split. */
const DECIMAL = "\u0001";

/** Splits, but not inside "1,5 l" and not inside "bakalie (rodzynki, orzechy)". */
function pieces(text: string, separator: RegExp): string[] {
  return text
    .replace(/(\d),(?=\d)/g, (whole, digit: string, at: number, all: string) =>
      // "imbir x2,2 pomidory": after a count the comma separates. "6x1,5 l" is one amount.
      /(?:^|[^\d\s])\s*x\s?\d*$/iu.test(all.slice(Math.max(0, at - 8), at)) ? whole : digit + DECIMAL,
    )
    // Only a closed pair of brackets. "masło :)" has one bracket too few.
    .replace(/\([^()]*\)/g, (note) => note.replace(/,/g, DECIMAL))
    .split(separator)
    .map((piece) => piece.split(DECIMAL).join(","));
}

const nothing = () => false;

/**
 * Lines, commas and semicolons; "1,5 l" stays in one piece. A line with a bullet is one
 * product, whatever commas are in it, unless the caller knows better. `whole` says so.
 */
export function splitList(
  text: string,
  known: (raw: string) => boolean = nothing,
): { text: string; whole: boolean }[] {
  const lines = withoutHeadings(
    text
      .replace(/[\u00a0\u202f]/g, " ")
      .split(/\r?\n/)
      .map((line) => line.replace(CHAT_PREFIX, "")),
    known,
  );
  const bullets = lines.filter((line) => BULLET.test(line)).length;
  const result: { text: string; whole: boolean }[] = [];
  for (const line of lines) {
    if (bullets >= 2 && BULLET.test(line)) {
      result.push({ text: clean(line), whole: true });
      continue;
    }
    // "1. mleko 2. chleb 3. masło" in one line.
    const numbered = /^\s*1[.)]\s*\p{L}/u.test(line) && /\s2[.)]\s*\p{L}/u.test(line);
    const spread = numbered ? line.replace(/(^|\s)\d{1,2}[.)]\s*(?=\p{L})/gu, "$1;") : line;
    for (const raw of pieces(spread, /[;•·\t,]|\s\+\s/u)) {
      const part = clean(raw);
      if (!part) continue;
      // "mleko, 2 l": the amount belongs to what stands before it. "ser 20 dag, 2 plastry" has
      // its amount already, so these are plasters.
      const before = result.at(-1)?.text;
      if (before && QUANTITY_ONLY.test(part) && !(/\d|^pół/iu.test(before) && known(part))) {
        result[result.length - 1].text += ` ${part}`;
      } else {
        result.push({ text: part, whole: false });
      }
    }
  }
  return result.filter((part) => /\p{L}/u.test(part.text));
}

export function sortByAisles(text: string, index: AisleIndex, limit = Infinity): SortedItem[] {
  const items: SortedItem[] = [];
  const known = (raw: string) =>
    findAisle(index, parseProduct(clean(raw.replace(LEADING_FILLER, "")), index).name) !== null;
  const push = (whole: string) => {
    if (items.length >= limit) return;
    // "Kochanie, weź proszę: mleko" and "Nabiał: mleko" are milk.
    const said = /^([^:]{2,60}):\s+(.+)$/u.exec(whole);
    const raw =
      said && known(said[2]) && (AISLE_NAMES.has(lower(said[1].trim())) || !known(said[1])) ? said[2] : whole;
    const { name, quantity } = parseProduct(clean(raw.replace(LEADING_FILLER, "")), index);
    const bare = clean(name.replace(LEADING_FILLER, ""));
    if (!bare || SMALL_TALK.has(lower(bare))) return;
    const aisle = findAisle(index, bare);
    items.push({
      id: `${items.length}`,
      name: capitalise(bare),
      quantity: quantity === null ? null : tidyQuantity(quantity),
      aisle: aisle ?? "other",
      recognised: aisle !== null,
    });
  };

  for (const { text: part, whole } of splitList(text, known)) {
    if (items.length >= limit) break;
    if (whole) {
      // "- chleb, płyn do naczyń" is two products, "- ser żółty, w plastrach" is one.
      const products: string[] = [];
      for (const piece of pieces(part, /,\s*/u)) {
        if (products.length > 0 && QUANTITY_ONLY.test(piece.trim())) products[products.length - 1] += ` ${piece}`;
        else products.push(piece);
      }
      if (
        products.length > 1 &&
        products.every((piece) => !/^\s*(?:w|we|z|ze|bez|do|na|dla|po)\s/iu.test(piece) && known(piece))
      ) {
        products.forEach(push);
        continue;
      }
    }
    // "chleb i masło" is two products, "kapusta z grochem i grzybami" is one dish.
    const said = part.replace(LEADING_FILLER, "");
    const halves = whole || /\sze?\s/iu.test(said) ? [said] : said.split(/\s+(?:i|oraz)\s+/iu);
    if (
      halves.length > 1 &&
      !index.exact.has(lower(part)) &&
      halves.every(known)
    ) {
      halves.forEach(push);
    } else {
      push(part);
    }
  }
  return items;
}

/** Groups in the order of the aisles, products in the order they were written. */
export function groupByAisle(
  items: readonly SortedItem[],
  order: readonly ShoppingCategory[] = SHOPPING_CATEGORIES,
): AisleGroup[] {
  return order
    .map((aisle) => ({ aisle, items: items.filter((item) => item.aisle === aisle) }))
    .filter((group) => group.items.length > 0);
}
