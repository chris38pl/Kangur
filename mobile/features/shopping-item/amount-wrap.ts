const NBSP = " ";

/**
 * Amount text for a list row, with line breaks only where they read well.
 *
 * A merged amount ("2 szt. + 4 szt. + 6 szt.") may wrap only before a "+",
 * which starts the next line ("+ 6 szt."). A number keeps its unit ("500 g",
 * "2 szt."), so a line never ends with a bare "2".
 */
export function amountForWrapping(amount: string): string {
  return amount
    .replace(/ \+ /g, ` +${NBSP}`)
    .replace(/(\d) (?=[^\s+])/g, `$1${NBSP}`);
}
