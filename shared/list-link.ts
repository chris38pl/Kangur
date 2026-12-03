/**
 * A ready shopping list from a tool on getkangur.com, carried to the app inside a link:
 * kangur://lista#l=<packed list>. The site packs it, the app hands the packed text to the
 * API, and the API unpacks and checks it again: everything in a link is untrusted.
 *
 * Plain code without platform APIs (no btoa, TextEncoder or Buffer), so the site, the
 * server and the app on Hermes read it the same way.
 */

export type LinkedListItem = {
  name: string;
  amount: string | null;
  note: string | null;
  /** The aisle the site knows ("vegetables"); the server checks it. */
  category: string | null;
};

export type LinkedList = {
  /** The list name in Kangur: "Wigilia, do 13 grudnia". */
  title: string;
  /** Language of the product names, for the aisles: "pl". */
  locale: string;
  items: LinkedListItem[];
};

/** The app path the link opens: kangur://lista. */
export const LIST_LINK_PATH = "lista";
export const LIST_LINK_MARK = "#l=";
/** Format of the packed list; a new one gets a new number. */
const VERSION = 1;

export const LIST_LINK_MAX_ITEMS = 150;
const MAX_TITLE = 64;
const MAX_NAME = 120;
const MAX_AMOUNT = 64;
const MAX_NOTE = 200;
const MAX_LOCALE = 8;
const MAX_CATEGORY = 24;
/** Far longer than any list of 150 products, so somebody wrote it by hand. */
export const LIST_LINK_MAX_CHARS = 30_000;

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function utf8Bytes(text: string): number[] {
  const escaped = encodeURIComponent(text);
  const bytes: number[] = [];
  for (let i = 0; i < escaped.length; i += 1) {
    if (escaped[i] === "%") {
      bytes.push(parseInt(escaped.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(escaped.charCodeAt(i));
    }
  }
  return bytes;
}

function utf8Text(bytes: readonly number[]): string {
  let escaped = "";
  for (const byte of bytes) escaped += `%${byte.toString(16).padStart(2, "0")}`;
  return decodeURIComponent(escaped);
}

function toBase64Url(bytes: readonly number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const left = bytes.length - i;
    out += ALPHABET[(chunk >> 18) & 63]! + ALPHABET[(chunk >> 12) & 63]!;
    if (left > 1) out += ALPHABET[(chunk >> 6) & 63]!;
    if (left > 2) out += ALPHABET[chunk & 63]!;
  }
  return out;
}

function fromBase64Url(text: string): number[] | null {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) return null;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 255);
    }
  }
  return bytes;
}

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return Array.from(text).slice(0, max).join("");
}

/** "#l=…": the end of a link to the app. Empty items are left out. */
export function packListLink(list: LinkedList): string {
  const items = list.items
    .slice(0, LIST_LINK_MAX_ITEMS)
    .map((item) => {
      const row = [
        item.name.trim(),
        item.amount?.trim() ?? "",
        item.note?.trim() ?? "",
        item.category?.trim() ?? "",
      ];
      while (row.length > 1 && row[row.length - 1] === "") row.pop();
      return row;
    })
    .filter((row) => row[0] !== "");
  const json = JSON.stringify([VERSION, list.locale, list.title.trim(), items]);
  return LIST_LINK_MARK + toBase64Url(utf8Bytes(json));
}

/**
 * The list inside a link (a whole kangur://lista#l=… address, or only its end), or null
 * when there is none or it does not hold together. Long texts are cut to the item limits.
 */
export function unpackListLink(text: string): LinkedList | null {
  if (typeof text !== "string" || text.length > LIST_LINK_MAX_CHARS) return null;
  const at = text.indexOf(LIST_LINK_MARK);
  if (at < 0) return null;
  const bytes = fromBase64Url(text.slice(at + LIST_LINK_MARK.length));
  if (!bytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(utf8Text(bytes));
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed[0] !== VERSION) return null;
  const [, locale, title, rows] = parsed as unknown[];
  const cleanTitle = clean(title, MAX_TITLE);
  const cleanLocale = clean(locale, MAX_LOCALE);
  if (!cleanTitle || !cleanLocale || !Array.isArray(rows)) return null;

  const items: LinkedListItem[] = [];
  for (const row of rows) {
    if (items.length >= LIST_LINK_MAX_ITEMS) break;
    if (!Array.isArray(row)) continue;
    const name = clean(row[0], MAX_NAME);
    if (!name) continue;
    items.push({
      name,
      amount: clean(row[1], MAX_AMOUNT),
      note: clean(row[2], MAX_NOTE),
      category: clean(row[3], MAX_CATEGORY),
    });
  }
  if (items.length === 0) return null;
  return { title: cleanTitle, locale: cleanLocale.toLowerCase(), items };
}
