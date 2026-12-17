import assert from "node:assert/strict";
import test from "node:test";

import {
  CONNECT_TIMEOUT_SECONDS,
  databaseUrlWithLimits,
  POOL_TIMEOUT_SECONDS,
} from "./databaseUrl.ts";

const HOST = "postgresql://app:secret@ep-test-pooler.example.com/kangur";

test("an address without parameters gets both limits", () => {
  assert.equal(databaseUrlWithLimits(HOST), `${HOST}?connect_timeout=20&pool_timeout=30`);
});

test("limits go after the parameters that are there", () => {
  const url = `${HOST}?sslmode=require&channel_binding=require`;
  assert.equal(databaseUrlWithLimits(url), `${url}&connect_timeout=20&pool_timeout=30`);
});

test("a limit set by hand in the address stays", () => {
  const connect = `${HOST}?connect_timeout=12&sslmode=require`;
  assert.equal(databaseUrlWithLimits(connect), `${connect}&pool_timeout=30`);
  const pool = `${HOST}?sslmode=require&pool_timeout=0`;
  assert.equal(databaseUrlWithLimits(pool), `${pool}&connect_timeout=20`);
  const both = `${HOST}?connect_timeout=12&pool_timeout=15`;
  assert.equal(databaseUrlWithLimits(both), both);
});

test("the rest of the address does not change, also a password with special characters", () => {
  const url = "postgres://app:a%2Fb%3Fc%26d+e~f^g@host:5432/kangur?options=endpoint%3Dep-test";
  const result = databaseUrlWithLimits(url);
  assert.ok(result?.startsWith(`${url}&`));
  assert.equal(new URL(result).password, new URL(url).password);
});

test("spaces and a line break around the address do not end up inside it", () => {
  assert.equal(databaseUrlWithLimits(` ${HOST}\r\n`), databaseUrlWithLimits(HOST));
});

test("no address or another kind of address is left to Prisma", () => {
  for (const raw of [undefined, "", "  ", "prisma+postgres://accelerate.example.com/?api_key=x"]) {
    assert.equal(databaseUrlWithLimits(raw), undefined);
  }
});

test("the limit for the whole wait is longer than the one for opening a connection", () => {
  // Prisma counts opening a connection into pool_timeout: the other way round the shorter
  // pool_timeout would end the wait first and connect_timeout would change nothing.
  assert.ok(POOL_TIMEOUT_SECONDS > CONNECT_TIMEOUT_SECONDS);
});
