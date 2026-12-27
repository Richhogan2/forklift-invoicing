import assert from "node:assert/strict";
import test from "node:test";
import { canAttachLine, unchangedWriteConflict } from "./line-guard.ts";

const shop = "shop-1";

test("starting a job only adds labor when that job is open in this shop", () => {
  assert.equal(canAttachLine({ shopId: shop, status: "pending" }, shop), true);
  assert.equal(canAttachLine({ shopId: shop, status: "new" }, shop), true);
  assert.equal(canAttachLine({ shopId: shop, status: "completed" }, shop), false);
  assert.equal(canAttachLine({ shopId: "shop-2", status: "pending" }, shop), false);
  assert.equal(canAttachLine(null, shop), false);
});

test("a labor or part write that changes nothing tells the phone to keep it", () => {
  assert.equal(unchangedWriteConflict(null, "labor"), "That work order is no longer on the shop.");
  assert.equal(unchangedWriteConflict({ status: "completed", started: true }, "labor"), "This work order was closed before the labor synced.");
  assert.equal(unchangedWriteConflict({ status: "completed", started: true }, "part"), "This work order was closed before the parts synced.");
  assert.equal(unchangedWriteConflict({ status: "pending", started: false }, "line"), "The work order has not been started on the shop yet.");
  assert.equal(unchangedWriteConflict({ status: "pending", started: true }, "labor"), "That labor line is not on the shop.");
  assert.equal(unchangedWriteConflict({ status: "pending", started: true }, "part"), "That part line is not on the shop.");
});
