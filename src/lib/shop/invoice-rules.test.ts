import assert from "node:assert/strict";
import test from "node:test";
import { unpricedPartCount } from "./books.ts";
import { jobPmAmount } from "./money.ts";
import { voidConfirmText } from "./decision-apply.ts";
import { PM_PLANS } from "./types.ts";

test("a no-charge part does not block the invoice", () => {
  assert.equal(unpricedPartCount([{ price: 0, description: "Warranty seal", noCharge: true }]), 0);
  assert.equal(unpricedPartCount([{ price: 0, description: "Seal" }]), 1);
});

test("a saved PM price does not follow a later catalog change", () => {
  const listed = PM_PLANS.find((plan) => plan.id === "lpg")?.price ?? 0;
  assert.equal(jobPmAmount({ orderType: "pm", pmPlan: "lpg", pmAmount: listed }), listed);
  assert.equal(jobPmAmount({ orderType: "pm", pmPlan: "lpg", pmAmount: 180 }), 180);
  assert.notEqual(180, listed);
});

test("voiding an invoice already sent to QuickBooks warns to void it there too", () => {
  assert.match(voidConfirmText(true), /void it there too/);
  assert.match(voidConfirmText(true), /will not remove it from QuickBooks/);
  assert.doesNotMatch(voidConfirmText(false), /QuickBooks/);
});
