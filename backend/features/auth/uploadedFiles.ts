/**
 * Files a deleted account leaves in UploadThing: today only the pictures attached to
 * feedback. The database rows go with the account (cascade), the files do not, so the
 * account deletion removes them too.
 *
 * Pure: no Prisma, no UploadThing import and no path aliases, so
 * `node --test --experimental-strip-types` runs the tests directly.
 */

/** Deletes files by their UploadThing keys. `UTApi.deleteFiles` in production. */
export type RemoveFiles = (
  keys: string[],
) => Promise<{ readonly success: boolean; readonly deletedCount: number }>;

export type RemoveFilesOutcome =
  | { kind: "none" }
  | { kind: "removed"; count: number; deleted: number }
  | { kind: "failed"; count: number; reason: string };

/** How long an account deletion waits for UploadThing before it answers anyway. */
export const REMOVE_FILES_TIMEOUT_MS = 5_000;

/** Each key once, empty ones dropped. */
export function uploadedFileKeys(
  rows: ReadonlyArray<{ attachmentKey: string | null }>,
): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    const key = row.attachmentKey?.trim();
    if (key) keys.add(key);
  }
  return [...keys];
}

/** A short reason for the server log. */
function reasonOf(error: unknown): string {
  const text = error instanceof Error ? error.message || error.name : String(error);
  return text.slice(0, 200);
}

/**
 * Removes the files and reports what happened. Never throws and never waits longer than
 * `timeoutMs`: the account is already gone from the database by then, and a missing token,
 * an outage or a slow answer of UploadThing must not turn the deletion into an error.
 */
export async function removeUploadedFiles(
  keys: readonly string[],
  remove: RemoveFiles,
  timeoutMs: number = REMOVE_FILES_TIMEOUT_MS,
): Promise<RemoveFilesOutcome> {
  if (keys.length === 0) return { kind: "none" };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
  });

  try {
    // remove() may also throw before it returns a promise (no token, for example).
    const result = await Promise.race([
      Promise.resolve().then(() => remove([...keys])),
      timeout,
    ]);
    if (!result.success) {
      return { kind: "failed", count: keys.length, reason: "not_successful" };
    }
    return { kind: "removed", count: keys.length, deleted: result.deletedCount };
  } catch (error) {
    return { kind: "failed", count: keys.length, reason: reasonOf(error) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
