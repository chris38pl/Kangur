import assert from "node:assert/strict";
import test from "node:test";

import { amountForWrapping } from "./amount-wrap.ts";

const NBSP = " ";
/** Show non-breaking spaces as "~" so the expected strings stay readable. */
const shown = (s: string) => s.replaceAll(NBSP, "~");

test("a merged amount breaks only before a plus", () => {
  assert.equal(
    shown(amountForWrapping("2 szt. + 4 szt. + 6 szt. + 1 szt.")),
    "2~szt. +~4~szt. +~6~szt. +~1~szt.",
  );
  assert.equal(
    shown(amountForWrapping("200 g + 100 g + 200 g")),
    "200~g +~100~g +~200~g",
  );
});

test("a number keeps its unit", () => {
  assert.equal(shown(amountForWrapping("500 g")), "500~g");
  assert.equal(shown(amountForWrapping("1,5 kg")), "1,5~kg");
  assert.equal(
    shown(amountForWrapping("1 opakowanie (400 g)")),
    "1~opakowanie (400~g)",
  );
});

test("words without numbers still wrap normally", () => {
  assert.equal(shown(amountForWrapping("do smaku")), "do smaku");
  assert.equal(shown(amountForWrapping("1 duża paczka")), "1~duża paczka");
});

test("a plus between bare numbers stays with the next number", () => {
  assert.equal(shown(amountForWrapping("2 + 3")), "2 +~3");
});

test("the visible text does not change", () => {
  const amount = "1 kg + 500 g + 500 g";
  assert.equal(amountForWrapping(amount).replaceAll(NBSP, " "), amount);
});
