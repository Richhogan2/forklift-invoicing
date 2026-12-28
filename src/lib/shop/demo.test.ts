import assert from "node:assert/strict";
import test from "node:test";
import { companyBooks } from "./books.ts";
import { demoSeed } from "./demo.ts";
import { pmBooks } from "./pm-due.ts";

test("the demo shop is a full sample and stays off the real database", () => {
  const demo = demoSeed();
  assert.equal(demo.settings.shopName, "Demo Shop");
  assert.equal(demo.companies.length, 20);
  assert.equal(demo.jobs.length, 20);
  assert.equal(demo.purchaseOrders.length, 20);
  assert.equal(demo.partsOrders.length, 20);
  assert.equal(demo.members[0]?.role, "owner");
  assert.deepEqual(demo.members.map((member) => member.role), ["owner", "dispatcher", "tech"]);
  assert.ok(demo.jobs.some((job) => job.assignedUserId === "demo-tech" && job.status === "pending"));
  assert.ok(demo.jobs.some((job) => job.assignedUserId === "demo-tech" && job.status === "new"));
  assert.ok(demo.jobs.some((job) => job.status === "pending" && job.workNotes.length > 40));
  assert.ok(demo.jobs.some((job) => job.orderType === "pm"));
  assert.ok(demo.partsOrders.every((order) => order.lines[0] && order.lines[0].cost < order.lines[0].price));
  const books = companyBooks(demo.jobs, demo.partsOrders, "months", new Date(), demo.purchaseOrders, demo.members);
  assert.ok(books.workTotal > 0);
  assert.ok(pmBooks(demo.jobs).trucks >= 1);
});
