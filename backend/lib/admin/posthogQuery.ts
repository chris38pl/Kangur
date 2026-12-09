/**
 * Read-only HogQL queries against PostHog's query API, for the admin panel.
 *
 * The app's own POSTHOG_KEY only sends events and cannot read them. Reading needs a
 * personal API key with "Query: Read" on the Kangur project (POSTHOG_PERSONAL_API_KEY)
 * and the project's number (POSTHOG_PROJECT_ID). Without them the panel says so and
 * shows what the database knows.
 */

/** PostHog's EU cloud. The app sends events to eu.i.posthog.com; the API is here. */
export const POSTHOG_API_HOST = "https://eu.posthog.com";

/** A slow PostHog must not hold the panel: after this the page shows what it has. */
export const POSTHOG_TIMEOUT_MS = 8_000;

export type PostHogReader = { key: string; projectId: string };

/** Values for `{name}` placeholders: PostHog puts them in as constants, never as code. */
export type HogQLValues = Record<string, string | number>;

export type HogQLAnswer =
  | { state: "ok"; columns: string[]; rows: unknown[][] }
  /** No key or project number on this server. */
  | { state: "off" }
  /** "HTTP 503", "timeout", "network" or "bad answer". Never the key or the query. */
  | { state: "error"; detail: string };

/** The reader from the server's environment, or null when a value is missing or odd. */
export function postHogReader(env: Record<string, string | undefined>): PostHogReader | null {
  const key = env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = env.POSTHOG_PROJECT_ID?.trim();
  if (!key || !projectId || !/^\d+$/.test(projectId)) return null;
  return { key, projectId };
}

/** The answer's columns and rows, or an error when PostHog sent something else. */
export function readHogQLBody(body: unknown): HogQLAnswer {
  if (!body || typeof body !== "object") return { state: "error", detail: "bad answer" };
  const { columns, results } = body as { columns?: unknown; results?: unknown };
  if (
    !Array.isArray(columns) ||
    !columns.every((column) => typeof column === "string") ||
    !Array.isArray(results) ||
    !results.every((row) => Array.isArray(row))
  ) {
    return { state: "error", detail: "bad answer" };
  }
  return { state: "ok", columns: columns as string[], rows: results as unknown[][] };
}

/** One HogQL query. Never throws: a failure comes back as `state: "error"`. */
export async function runHogQL(
  reader: PostHogReader | null,
  query: string,
  values: HogQLValues,
  options: { name?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<HogQLAnswer> {
  if (!reader) return { state: "off" };
  const fetchImpl = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchImpl(`${POSTHOG_API_HOST}/api/projects/${reader.projectId}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${reader.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query, values }, name: options.name }),
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? POSTHOG_TIMEOUT_MS),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { state: "error", detail: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }

  if (!response.ok) return { state: "error", detail: `HTTP ${response.status}` };
  try {
    return readHogQLBody(await response.json());
  } catch {
    return { state: "error", detail: "bad answer" };
  }
}
