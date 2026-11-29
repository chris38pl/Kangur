import { resolveAppLocale } from "@shared/locales";

/** The site. The app opens its legal pages there, in the in-app browser. */
export const SITE_ORIGIN = "https://www.getkangur.com";

export type LegalPage = "privacy" | "terms";

/**
 * A legal page of the site in the app's language. The language is part of the address, so
 * the site keeps it and does not switch to the phone's language (the app has its own
 * language setting). Polish and English have their own text; the other languages get the
 * English text with the menu in their language, the same as on the site.
 */
export function legalPageUrl(
  page: LegalPage,
  locale: string | null | undefined,
): string {
  return `${SITE_ORIGIN}/${resolveAppLocale(locale)}/${page}`;
}
