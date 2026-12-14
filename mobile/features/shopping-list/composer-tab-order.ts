/**
 * The tabs that add products on the list screen, new list and edited list alike.
 *
 * Owner's order (14 XII 2026): "Ręcznie", "Tekst, zdjęcie", "Danie", "Historia".
 * The dish form was a "Danie" button in the text tab from 3 XII (1.0.10); now it
 * has its own tab before "Historia". Pure: tests run on plain Node.
 */
import type { ListEntryFocus } from "./pending-list-focus";

export type ComposerTab = "manual" | "text" | "dish" | "history";

export function composerTabKeys(input: {
  /** The dish form is on (`isMealProposalEnabled`). */
  showDish: boolean;
  /** Suggestions from previous lists are on (`isHistorySuggestionsEnabled`). */
  showHistory: boolean;
}): ComposerTab[] {
  const tabs: ComposerTab[] = ["manual", "text"];
  if (input.showDish) tabs.push("dish");
  if (input.showHistory) tabs.push("history");
  return tabs;
}

/**
 * The tab a list opens on when the way it was made chose one: "Z przepisu" opens
 * the dish form, the AI ways the text tab, "Pusta lista" the manual tab.
 */
export function composerTabForEntry(
  focus: ListEntryFocus,
  input: { showDish: boolean },
): ComposerTab {
  if (focus === "meal") return input.showDish ? "dish" : "text";
  if (focus === "ai") return "text";
  return "manual";
}
