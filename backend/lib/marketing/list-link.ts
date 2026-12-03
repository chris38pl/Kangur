import { LIST_LINK_PATH, packListLink } from "@shared/list-link";

import { compareVersions } from "@/lib/clientVersion";
import type { KangurPart } from "@/lib/marketing/lists/parts";

/** The first app version that opens kangur://lista ("Otwórz w Kangurze"). */
export const OPENS_LIST_LINKS = "1.0.10";

/**
 * "Otwórz w Kangurze" shows once the stores have an app that opens it: on production when
 * APP_LATEST_VERSION is 1.0.10 or later (read at build, so a redeploy after the bump), and
 * always on staging, previews and localhost, where Kangur TEST is. Before that, 1.0.9 would
 * open on a "not found" screen.
 */
export function showOpenInKangur(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (env.VERCEL_ENV !== "production") return true;
  const order = compareVersions(env.APP_LATEST_VERSION?.trim() ?? "", OPENS_LIST_LINKS);
  return order === 0 || order === 1;
}

/** The address the store app answers; previews and staging talk to Kangur TEST. */
const STORE_HOSTS = new Set(["www.getkangur.com", "getkangur.com"]);

/** kangur:// on the real site, kangur-test:// on staging, previews and localhost. */
export function appSchemeForHost(host: string): "kangur" | "kangur-test" {
  return STORE_HOSTS.has(host.toLowerCase()) ? "kangur" : "kangur-test";
}

/**
 * "Otwórz w Kangurze": kangur://lista#l=… with the list inside. The app makes the list
 * without AI. Like the invitation button, it works only where Kangur is installed.
 */
export function appListLink(host: string, part: Pick<KangurPart, "title" | "items">): string {
  return `${appSchemeForHost(host)}://${LIST_LINK_PATH}${packListLink({
    title: part.title,
    locale: "pl",
    items: part.items,
  })}`;
}
