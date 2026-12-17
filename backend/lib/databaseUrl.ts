/**
 * How long the server waits for the database.
 *
 * Neon puts the database to sleep after a few minutes without traffic. Waking it up takes
 * about half a second, but once in a while 7 s and more. Prisma gives up after 5 s
 * (connect_timeout), and then the admin panel shows an error page. Its second limit,
 * pool_timeout (10 s), runs from the moment a query asks for a connection. It covers opening
 * a new one too, so it has to be the longer of the two.
 */
export const CONNECT_TIMEOUT_SECONDS = 20;
export const POOL_TIMEOUT_SECONDS = 30;

/**
 * DATABASE_URL with both limits added. A limit that is already in the address stays.
 * The address holds a password, so the text is only extended, never taken apart and rebuilt.
 * Undefined when there is nothing to extend (no address, as in a build without a database, or
 * an address that is not plain Postgres): Prisma then reads the variable by itself, as before.
 */
export function databaseUrlWithLimits(raw: string | undefined): string | undefined {
  const url = raw?.trim();
  if (!url || !/^postgres(ql)?:\/\//.test(url)) return undefined;
  const limits = [
    ["connect_timeout", CONNECT_TIMEOUT_SECONDS],
    ["pool_timeout", POOL_TIMEOUT_SECONDS],
  ] as const;
  return limits.reduce((address, [name, seconds]) => {
    if (new RegExp(`[?&]${name}=`).test(address)) return address;
    return `${address}${address.includes("?") ? "&" : "?"}${name}=${seconds}`;
  }, url);
}
