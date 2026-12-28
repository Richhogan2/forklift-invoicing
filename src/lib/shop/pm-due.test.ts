import assert from "node:assert/strict";
import test from "node:test";
import { pmBooks, pmDueList, pmDueSummary } from "./pm-due.ts";
import type { Job } from "./types.ts";

const now = new Date("2026-12-16T12:00:00.000Z").getTime();

function job(patch: Partial<Job> & Pick<Job, "id" | "orderType" | "status" | "createdAt">): Job {
  return {
    number: 1,
    customerName: "Sam",
    company: "Harbor Lift",
    phone: "401-555-0101",
    email: "",
    street: "",
    state: "",
    zip: "",
    contactPhone: "",
    truckMake: "Clark",
    truckModel: "C25",
    truckSerial: "CL-1001",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    pmPlan: "lpg",
    pmChecks: {},
    description: "",
    workNotes: "",
    creatorInitials: "",
    startedAt: null,
    completedAt: null,
    labor: [],
    parts: [],
    taxPercent: 0,
    signature: null,
    signerName: "",
    signedAt: null,
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
    ...patch,
    assignedUserId: patch.assignedUserId ?? "",
    assignedName: patch.assignedName ?? "",
  };
}

test("planned maintenance follows the last PM on each truck", () => {
  const rows = pmDueList(
    [
      job({ id: "old", orderType: "pm", status: "completed", createdAt: "2026-01-01T00:00:00.000Z", completedAt: "2026-04-01T00:00:00.000Z" }),
      job({ id: "new", orderType: "pm", status: "completed", createdAt: "2026-08-01T00:00:00.000Z", completedAt: "2026-08-01T00:00:00.000Z", number: 2 }),
      job({ id: "repair", orderType: "repair", status: "completed", createdAt: "2025-01-01T00:00:00.000Z", truckSerial: "NEVER", company: "No PM Co" }),
      job({
        id: "late",
        orderType: "pm",
        status: "completed",
        createdAt: "2026-03-01T00:00:00.000Z",
        completedAt: "2026-03-01T00:00:00.000Z",
        company: "Bay Forklift",
        truckMake: "Toyota",
        truckModel: "8FGU25",
        truckSerial: "TY-1",
      }),
      job({
        id: "open",
        orderType: "pm",
        status: "pending",
        createdAt: "2026-12-01T00:00:00.000Z",
        company: "Yard",
        truckSerial: "YL-1",
      }),
    ],
    now,
  );
  assert.equal(rows.some((row) => row.company === "No PM Co"), false);
  const harbor = rows.find((row) => row.truck.includes("CL-1001"));
  assert.equal(harbor?.jobId, "new");
  assert.equal(harbor?.band, "due");
  assert.equal(harbor?.pmCount, 2);
  const bay = rows.find((row) => row.company === "Bay Forklift");
  assert.equal(bay?.band, "overdue");
  const yard = rows.find((row) => row.company === "Yard");
  assert.equal(yard?.band, "open");
  assert.ok((bay?.days ?? 0) > (harbor?.days ?? 0));
  const summary = pmDueSummary(rows);
  assert.equal(summary.total, 3);
  assert.equal(summary.open, 1);
  assert.equal(summary.closed, 2);
  assert.equal(summary.due, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.types.find((item) => item.id === "lpg")?.count, 3);
  const books = pmBooks(
    [
      job({ id: "old", orderType: "pm", status: "completed", createdAt: "2026-01-01T00:00:00.000Z", completedAt: "2026-04-01T00:00:00.000Z" }),
      job({ id: "new", orderType: "pm", status: "completed", createdAt: "2026-08-01T00:00:00.000Z", completedAt: "2026-08-01T00:00:00.000Z", number: 2 }),
      job({
        id: "open",
        orderType: "pm",
        status: "pending",
        createdAt: "2026-12-01T00:00:00.000Z",
        company: "Yard",
        truckSerial: "YL-1",
        pmPlan: "electric",
      }),
    ],
    now,
  );
  assert.equal(books.closedInvoices, 2);
  assert.equal(books.openInvoices, 1);
  assert.equal(books.openMoney, 125);
  assert.equal(books.closedMoney, 400);
  assert.equal(books.types.find((item) => item.id === "electric")?.trucks, 1);
});
