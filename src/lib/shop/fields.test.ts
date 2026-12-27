import assert from "node:assert/strict";
import test from "node:test";
import { clampNumber, cleanText, decimalText, fieldText } from "./fields.ts";

test("text fields drop control characters and extra length", () => {
  assert.equal(cleanText("  North\u0000 Quay  ", 20), "North Quay");
  assert.equal(cleanText("a".repeat(30), 4), "aaaa");
  assert.equal(fieldText("401-555-0101abc", "tel"), "401-555-0101");
  assert.equal(fieldText("02860abc", "numeric"), "02860");
  assert.equal(fieldText(" desk@sample.test ", "email"), "desk@sample.test");
});

test("amounts cannot be negative or past the cap", () => {
  assert.equal(clampNumber(-5, 100), 0);
  assert.equal(clampNumber(2500000, 1_000_000), 1_000_000);
  assert.equal(clampNumber("12.345", 100), 12.35);
  assert.equal(decimalText("99abc.129"), "99.12");
  assert.equal(decimalText("2000000"), "1000000");
});
