import { inviteTokenFromUrl } from "@/lib/invite/invite-url";
import { listLinkRoute } from "@/lib/list-link/list-link-route";

/**
 * Links that open the app from outside. An invitation link of the site (the code on the
 * inviter's screen, a shared link, the e-mail) goes straight to "Join"; the old
 * kangur://invite/<token> links already have their route. Everything else stays as it is.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const token = inviteTokenFromUrl(path);
    if (token) return `/invite/${token}`;
    // "Otwórz w Kangurze" on getkangur.com: kangur://lista#l=<list>.
    const listRoute = listLinkRoute(path);
    if (listRoute) return listRoute;
  } catch {
    // A link we cannot read opens the app where it would have anyway.
  }
  return path;
}
