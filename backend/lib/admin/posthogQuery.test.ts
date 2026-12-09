import assert from "node:assert/strict";
import test from "node:test";

import { postHogReader, readHogQLBody, runHogQL } from "@/lib/admin/posthogQuery";

const READER = { key: "phx_test_key", projectId: "373876" };

function answer(status: number, body: unknown): typeof fetch {
  return (async () =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as typeof fetch;
}

test("the reader needs a key and a numeric project", () => {
  assert.equal(postHogReader({}), null);
  assert.equal(postHogReader({ POSTHOG_PERSONAL_API_KEY: "phx_a" }), null);
  assert.equal(postHogReader({ POSTHOG_PERSONAL_API_KEY: "phx_a", POSTHOG_PROJECT_ID: "abc/../1" }), null);
  assert.deepEqual(postHogReader({ POSTHOG_PERSONAL_API_KEY: " phx_a ", POSTHOG_PROJECT_ID: " 373876 " }), {
    key: "phx_a",
    projectId: "373876",
  });
});

test("without a reader nothing is sent", async () => {
  let called = false;
  const result = await runHogQL(null, "SELECT 1", {}, {
    fetchImpl: (async () => {
      called = true;
      return new Response("{}");
    }) as typeof fetch,
  });
  assert.deepEqual(result, { state: "off" });
  assert.equal(called, false);
});

test("the query goes to the EU API with the key, the values and the name", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const result = await runHogQL(READER, "SELECT {x}", { x: "production" }, {
    name: "kangur-test",
    fetchImpl: (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response(JSON.stringify({ columns: ["n"], results: [[3]] }));
    }) as unknown as typeof fetch,
  });
  assert.deepEqual(result, { state: "ok", columns: ["n"], rows: [[3]] });
  assert.ok(seen);
  const sent = seen as { url: string; init: RequestInit };
  assert.equal(sent.url, "https://eu.posthog.com/api/projects/373876/query/");
  assert.equal(sent.init.method, "POST");
  assert.equal((sent.init.headers as Record<string, string>).Authorization, "Bearer phx_test_key");
  assert.deepEqual(JSON.parse(String(sent.init.body)), {
    query: { kind: "HogQLQuery", query: "SELECT {x}", values: { x: "production" } },
    name: "kangur-test",
  });
});

test("a failure comes back as a short reason, never as an exception", async () => {
  assert.deepEqual(await runHogQL(READER, "SELECT 1", {}, { fetchImpl: answer(503, "busy") }), {
    state: "error",
    detail: "HTTP 503",
  });
  assert.deepEqual(await runHogQL(READER, "SELECT 1", {}, { fetchImpl: answer(200, "not json") }), {
    state: "error",
    detail: "bad answer",
  });
  const offline = (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  assert.deepEqual(await runHogQL(READER, "SELECT 1", {}, { fetchImpl: offline }), {
    state: "error",
    detail: "network",
  });
  const slow = (async (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as unknown as typeof fetch;
  assert.deepEqual(await runHogQL(READER, "SELECT 1", {}, { fetchImpl: slow, timeoutMs: 20 }), {
    state: "error",
    detail: "timeout",
  });
});

test("an answer without columns and rows is not trusted", () => {
  assert.deepEqual(readHogQLBody(null), { state: "error", detail: "bad answer" });
  assert.deepEqual(readHogQLBody({ columns: ["n"] }), { state: "error", detail: "bad answer" });
  assert.deepEqual(readHogQLBody({ columns: [1], results: [] }), { state: "error", detail: "bad answer" });
  assert.deepEqual(readHogQLBody({ columns: ["n"], results: [3] }), { state: "error", detail: "bad answer" });
  assert.deepEqual(readHogQLBody({ columns: ["n"], results: [] }), { state: "ok", columns: ["n"], rows: [] });
});
