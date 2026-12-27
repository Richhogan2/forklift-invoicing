import assert from "node:assert/strict";
import test from "node:test";
import {
  emailField,
  moneyField,
  phoneField,
  qtyField,
  recordId,
  signatureField,
  signerNameField,
  stateField,
  zipField,
} from "./server-validate.ts";

const id = "11111111-1111-4111-8111-111111111111";

function rejects(fn: () => unknown) {
  assert.throws(fn);
}

test("server validation rejects bad work-order input", () => {
  assert.equal(recordId(id, "Work order"), id);
  rejects(() => recordId("not-an-id", "Work order"));
  assert.equal(phoneField("401-555-0101", "company phone number", true), "401-555-0101");
  rejects(() => phoneField("abc", "company phone number", true));
  rejects(() => phoneField("123", "company phone number", true));
  assert.equal(emailField("desk@sample.test", true), "desk@sample.test");
  rejects(() => emailField("desk@sample", true));
  assert.equal(emailField("desk@", false), "desk@");
  rejects(() => emailField("desk@.test", false));
  assert.equal(zipField("02860", true), "02860");
  assert.equal(zipField("02860-1234", true), "02860-1234");
  assert.equal(zipField("028", false), "028");
  rejects(() => zipField("0286", true));
  assert.equal(stateField("Rhode Island"), "Rhode Island");
  rejects(() => stateField("RI2"));
  assert.equal(moneyField(12.345), 12.35);
  rejects(() => moneyField(-1));
  rejects(() => moneyField(1_000_001));
  rejects(() => qtyField(0));
  rejects(() => qtyField(10_001));
  rejects(() => signatureField("not-a-signature"));
  assert.equal(signerNameField("Sam Harbor"), "Sam Harbor");
  rejects(() => signerNameField("A"));
});
