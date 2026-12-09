/** Admin panel addresses. Plain constants: client components import them too. */

export const ADMIN_HOME = "/admin";
export const ADMIN_SIGN_IN = "/admin/logowanie";
export const ADMIN_NO_ACCESS = "/admin/brak-dostepu";
export const ADMIN_SEARCH = "/admin/szukaj";
export const ADMIN_ACTIVITY = "/admin/aktywnosc";
export const ADMIN_PEOPLE = "/admin/ludzie";
export const ADMIN_HOUSEHOLDS = "/admin/domy";
export const ADMIN_AI = "/admin/ai";
export const ADMIN_FEEDBACK = "/admin/zgloszenia";
export const ADMIN_TECH = "/admin/technika";

/** Query parameter that adds test accounts and the owner's own to the numbers. */
export const INCLUDE_TAGGED_PARAM = "testowe";

/** The panel and everything under it. Clerk runs in proxy.ts only for these paths. */
export function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_HOME || pathname.startsWith(`${ADMIN_HOME}/`);
}

/** `?testowe=1` turns the switch on; anything else leaves it off. */
export function readIncludeTagged(value: string | string[] | undefined): boolean {
  return (Array.isArray(value) ? value[0] : value) === "1";
}
