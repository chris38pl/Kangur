import type { LinkedListItem } from "@shared/list-link";

import { formatLine, type ListLine } from "@/lib/marketing/lists/format";
import { plainSpaces } from "@/lib/marketing/typography";

/** The most text Kangur takes in at once: MAX_INGEST_TEXT_CHARS in the app's own API. */
export const KANGUR_LIMIT = 8000;

/** A product of a tool, with its aisle when the tool knows it (the app's categories). */
export type PartLine = ListLine & { aisle?: string | null };

/** One trip to the shop, one list in Kangur. */
export type KangurPart = {
  key: string;
  label: string;
  count: number;
  /** For the "Schowek" tile: the list name, then one product per line. */
  text: string;
  /** For "Otwórz w Kangurze": the same list as a link, without AI (shared/list-link.ts). */
  title: string;
  items: LinkedListItem[];
};

/**
 * Text for the "Schowek" tile in Kangur: what the list is for, which becomes its name there,
 * then one product per line. No headings: Kangur has its own aisles, and it could take a
 * heading for a product. The same products go into the link for "Otwórz w Kangurze".
 */
export function kangurPart(
  key: string,
  label: string,
  title: string,
  lines: readonly PartLine[],
): KangurPart {
  return {
    key,
    label,
    count: lines.length,
    text: [plainSpaces(title), ...lines.map((line) => `- ${formatLine(line)}`)].join("\n"),
    title: plainSpaces(title),
    items: lines.map((line) => ({
      name: plainSpaces(line.name),
      amount: line.quantity ? plainSpaces(line.quantity) : null,
      note: line.note ? plainSpaces(line.note) : null,
      category: line.aisle ?? null,
    })),
  };
}

/**
 * Kangur keeps the first product of a name and drops the next ones, amounts and all. So
 * "mleko 1 l" and "mleko 2 l" go as one line, "Mleko 1 l + 2 l".
 */
export function oneOfEachName(lines: readonly PartLine[]): PartLine[] {
  const byName = new Map<string, PartLine>();
  for (const line of lines) {
    const key = plainSpaces(line.name).trim().toLocaleLowerCase("pl");
    const before = byName.get(key);
    if (!before) {
      byName.set(key, line);
      continue;
    }
    const join = (a?: string | null, b?: string | null) =>
      [...new Set([a, b].filter((part): part is string => Boolean(part)))].join(" + ") || null;
    const aisle = before.aisle ?? line.aisle;
    byName.set(key, {
      name: before.name,
      quantity: join(before.quantity, line.quantity),
      note: join(before.note, line.note),
      ...(aisle ? { aisle } : {}),
    });
  }
  return [...byName.values()];
}

/** A list too long for one go is taken in several. */
export function kangurParts(title: string, lines: readonly PartLine[]): KangurPart[] {
  const bundles: PartLine[][] = [];
  let room = 0;
  for (const line of oneOfEachName(lines)) {
    const cost = formatLine(line).length + 3;
    if (bundles.length === 0 || cost > room) {
      bundles.push([]);
      room = KANGUR_LIMIT - title.length - ", część 99".length;
    }
    bundles[bundles.length - 1].push(line);
    room -= cost;
  }
  return bundles.map((bundle, i) =>
    bundles.length === 1
      ? kangurPart("all", title, title, bundle)
      : kangurPart(`part-${i + 1}`, `Część ${i + 1}`, `${title}, część ${i + 1}`, bundle),
  );
}
