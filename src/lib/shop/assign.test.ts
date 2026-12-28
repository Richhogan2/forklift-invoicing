import assert from "node:assert/strict";
import test from "node:test";
import { assignedCounts, techCanSeeJob } from "./assign.ts";

const jobs = [
  { status: "new", assignedUserId: "rich" },
  { status: "pending", assignedUserId: "rich" },
  { status: "pending", assignedUserId: "alex" },
  { status: "completed", assignedUserId: "rich" },
  { status: "new", assignedUserId: "" },
];

test("a person only sees work orders linked to them", () => {
  assert.deepEqual(assignedCounts(jobs, "rich", false), { fresh: 1, waiting: 1 });
});

test("an administrator sees every open and pending work order", () => {
  assert.deepEqual(assignedCounts(jobs, "rich", true), { fresh: 2, waiting: 2 });
});

test("a tech sees their open invoices and every closed invoice", () => {
  assert.equal(techCanSeeJob({ status: "pending", assignedUserId: "rich" }, "rich", "tech"), true);
  assert.equal(techCanSeeJob({ status: "new", assignedUserId: "alex" }, "rich", "tech"), false);
  assert.equal(techCanSeeJob({ status: "completed", assignedUserId: "alex" }, "rich", "tech"), true);
  assert.equal(techCanSeeJob({ status: "new", assignedUserId: "alex" }, "rich", "dispatcher"), true);
});
