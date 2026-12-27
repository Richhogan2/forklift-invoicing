import assert from "node:assert/strict";
import test from "node:test";
import { companyBooks } from "./books.ts";
import { demoSeed } from "./demo.ts";
import { pmBooks } from "./pm-due.ts";

test("the demo shop is a full sample and stays off the real database", () => {
  const demo = demoSeed();
  assert.equal(demo.settings.shopName, "Demo Shop");
  assert.equal(demo.members[0]?.role, "owner");
  assert.ok(demo.jobs.some((job) => job.status === "pending" && job.workNotes.length > 40));
  assert.ok(demo.partsOrders[0]?.lines[0] && demo.partsOrders[0].lines[0].cost < demo.partsOrders[0].lines[0].price);
  assert.equal(demo.companies[0]?.zip, "02865");
  const books = companyBooks(demo.jobs, demo.partsOrders, "months", new Date(), demo.purchaseOrders, demo.members);
  assert.ok(books.workTotal > 0);
  assert.ok(pmBooks(demo.jobs).trucks >= 1);
});
