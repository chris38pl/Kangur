import { UTM_KEYS } from "@/lib/marketing/store-links";

/**
 * The address a visit is counted under: the page and its campaign, nothing more.
 * Other query parameters and the hash may carry an invitation token or a whole list
 * (`#t=`, `#k=`), so they never reach the counter. Pure, no Next or React imports.
 * `null`: the address cannot be read, so the visit is not counted.
 */
export function countedUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const campaign = new URLSearchParams();
  for (const key of UTM_KEYS) {
    const value = url.searchParams.get(key)?.trim();
    if (value) campaign.set(key, value.slice(0, 100));
  }
  const query = campaign.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}
