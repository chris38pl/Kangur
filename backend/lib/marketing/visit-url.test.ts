import assert from "node:assert/strict";
import test from "node:test";

import { countedUrl } from "@/lib/marketing/visit-url";

const SITE = "https://www.getkangur.com";

test("a plain page is counted as it is", () => {
  assert.equal(countedUrl(`${SITE}/faq`), `${SITE}/faq`);
  assert.equal(countedUrl(`${SITE}/`), `${SITE}/`);
});

test("the campaign stays, in a fixed order", () => {
  assert.equal(
    countedUrl(`${SITE}/?utm_campaign=mikolajki&utm_source=tiktok&utm_medium=video`),
    `${SITE}/?utm_source=tiktok&utm_medium=video&utm_campaign=mikolajki`,
  );
});

test("other parameters never reach the counter", () => {
  assert.equal(
    countedUrl(`${SITE}/invite?code=abc&email=ola%40example.com&utm_source=mail`),
    `${SITE}/invite?utm_source=mail`,
  );
  assert.equal(countedUrl(`${SITE}/lista-zakupow-na-tydzien?fbclid=XYZ&gclid=123`), `${SITE}/lista-zakupow-na-tydzien`);
});

test("an invitation token or a list in the hash is dropped", () => {
  const token = "a".repeat(43);
  assert.equal(countedUrl(`${SITE}/invite#t=${token}`), `${SITE}/invite`);
  assert.equal(countedUrl(`${SITE}/narzedzia#k=eyJpdGVtcyI6W119`), `${SITE}/narzedzia`);
});

test("empty and long campaign values", () => {
  assert.equal(countedUrl(`${SITE}/?utm_source=&utm_medium=%20`), `${SITE}/`);
  const long = "x".repeat(150);
  assert.equal(countedUrl(`${SITE}/?utm_source=${long}`), `${SITE}/?utm_source=${"x".repeat(100)}`);
});

test("an address that cannot be read is not counted", () => {
  assert.equal(countedUrl("not a url"), null);
});
