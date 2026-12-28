import assert from "node:assert/strict";
import test from "node:test";
import { hoursBoard, hoursOnDay, DAY_GOAL } from "./hours.ts";
import type { Job, PartsOrder, PurchaseOrder } from "./types.ts";

const now = new Date("2026-12-27T15:00:00");

function job(patch: Partial<Job>): Job {
  return {
    id: "job",
    number: 1,
    creatorInitials: "DD",
    customerName: "Sam",
    company: "Harbor",
    phone: "",
    email: "",
    street: "",
    state: "",
    zip: "",
    contactPhone: "",
    truckMake: "",
    truckModel: "",
    truckSerial: "",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    orderType: "repair",
    pmPlan: null,
    pmChecks: {},
    description: "",
    workNotes: "",
    status: "pending",
    createdAt: "2026-12-27T12:00:00",
    startedAt: "2026-12-27T12:00:00",
    completedAt: null,
    parts: [],
    taxPercent: 0,
    signature: null,
    signerName: "",
    signedAt: null,
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
    assignedUserId: "tech",
    assignedName: "Terry",
    linkedBy: "DD",
    ...patch,
    labor: patch.labor ?? [],
  };
}

test("a tech sees today's hours against an 8 hour day", () => {
  const board = hoursBoard(
    [
      job({
        labor: [{ id: "a", description: "Replaced the seal", hours: 5, rate: 135, addedBy: "TT", addedAt: "2026-12-27T10:00:00" }],
      }),
      job({
        id: "old",
        status: "completed",
        labor: [{ id: "b", description: "Earlier visit", hours: 3, rate: 135, addedBy: "TT", addedAt: "2026-12-20T10:00:00" }],
      }),
      job({
        id: "blank",
        labor: [{ id: "c", description: "", hours: 1, rate: 135, addedBy: "TT", addedAt: "2026-12-27T11:00:00" }],
      }),
    ],
    [{ creatorInitials: "DD" } as PartsOrder],
    [{ creatorInitials: "DD" } as PurchaseOrder],
    [
      { userId: "tech", name: "Terry", role: "tech", shortCode: "TT" },
      { userId: "desk", name: "Dana", role: "dispatcher", shortCode: "DD" },
    ],
    now,
  );
  const terry = board.techs[0];
  assert.equal(terry?.today, 5);
  assert.equal(terry?.total, 8);
  assert.equal(terry?.pending, 2);
  assert.equal(terry?.closed, 1);
  assert.ok((terry?.today ?? 0) < DAY_GOAL);
  assert.equal(board.dispatchers[0]?.created, 3);
  assert.equal(board.dispatchers[0]?.linked, 3);
  assert.equal(board.dispatchers[0]?.parts, 1);
  assert.equal(board.dispatchers[0]?.purchaseOrders, 1);
});

test("an administrator can look up one day for each tech", () => {
  const jobs = [
    job({
      labor: [{ id: "a", description: "Replaced the seal", hours: 5, rate: 135, addedBy: "TT", addedAt: "2026-12-27T10:00:00" }],
    }),
  ];
  const people = [{ userId: "tech", name: "Terry", role: "tech", shortCode: "TT" }];
  const day = hoursOnDay(jobs, people, "2026-12-27");
  assert.equal(day[0]?.hours, 5);
  assert.equal(day[0]?.lines[0]?.description, "Replaced the seal");
  assert.equal(hoursOnDay(jobs, people, "2026-12-01")[0]?.hours, 0);
});
