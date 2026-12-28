import assert from "node:assert/strict";
import test from "node:test";
import { laborRateAfterDecision, partMoneyAfterDecision } from "./decision-apply.ts";

test("approving a phone part applies no charge and does not keep a billed price", () => {
  const next = partMoneyAfterDecision({ price: 48, noCharge: false }, { price: 48, noCharge: true }, false);
  assert.equal(next.noCharge, true);
  assert.equal(next.price, 0);
});

test("approving a tech keeps the shop labor rate and part price", () => {
  assert.equal(laborRateAfterDecision(140, 90, true), 140);
  assert.equal(laborRateAfterDecision(140, 90, false), 90);
  const next = partMoneyAfterDecision({ price: 48, noCharge: false }, { price: 0, noCharge: true }, true);
  assert.deepEqual(next, { price: 48, noCharge: false });
});
