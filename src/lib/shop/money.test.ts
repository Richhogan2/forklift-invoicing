import assert from "node:assert/strict";
import test from "node:test";
import { laborAmount, partAmount, totals } from "./money.ts";

test("invoice totals round each line before adding", () => {
  const labor = [
    { id: "l1", description: "", hours: 1, rate: 1.005, addedBy: "" },
    { id: "l2", description: "", hours: 1, rate: 1.005, addedBy: "" },
  ];
  const parts = [
    { id: "p1", partNumber: "", description: "", qty: 1, price: 1.005, addedBy: "" },
    { id: "p2", partNumber: "", description: "", qty: 1, price: 1.005, addedBy: "" },
  ];
  const bill = totals({ labor, parts, taxPercent: 0, orderType: "repair", pmPlan: null });
  assert.equal(laborAmount(labor[0]), 1.01);
  assert.equal(partAmount(parts[0]), 1.01);
  assert.equal(bill.labor, 2.02);
  assert.equal(bill.parts, 2.02);
  assert.equal(bill.subtotal, 4.04);
  assert.equal(bill.labor, labor.reduce((sum, line) => sum + laborAmount(line), 0));
  assert.equal(bill.parts, parts.reduce((sum, line) => sum + partAmount(line), 0));
});

test("a no-charge part is not billed", () => {
  assert.equal(partAmount({ qty: 2, price: 40, noCharge: true }), 0);
  const bill = totals({
    labor: [],
    parts: [{ id: "p", partNumber: "", description: "Seal", qty: 2, price: 40, addedBy: "", noCharge: true }],
    taxPercent: 0,
    orderType: "repair",
    pmPlan: null,
  });
  assert.equal(bill.parts, 0);
  assert.equal(bill.total, 0);
});
