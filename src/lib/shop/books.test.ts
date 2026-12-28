import assert from "node:assert/strict";
import test from "node:test";
import { companyBooks } from "./books.ts";
import { billedFromCost, companyCost } from "./money.ts";
import type { Job, LaborLine, PartLine, PartsOrder, PurchaseOrder } from "./types.ts";

const now = new Date("2026-12-27T15:00:00.000Z");

function job(patch: Partial<Job> = {}): Job {
  return {
    id: "job-1",
    number: 1002,
    creatorInitials: "",
    customerName: "Evan",
    company: "East Side",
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
    createdAt: "2026-12-27T12:00:00.000Z",
    startedAt: "2026-12-27T12:00:00.000Z",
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

const labor = (patch: Partial<LaborLine>): LaborLine => ({
  id: "labor",
  description: "",
  hours: 1,
  rate: 135,
  addedBy: "",
  ...patch,
});

const part = (patch: Partial<PartLine>): PartLine => ({
  id: "part",
  partNumber: "",
  description: "",
  qty: 1,
  price: 0,
  addedBy: "",
  ...patch,
});

const po = (patch: Partial<PurchaseOrder>): PurchaseOrder => ({
  id: "po",
  number: 1,
  creatorInitials: "",
  description: "Hose",
  price: 86,
  cost: 0,
  markup: 0,
  status: "open",
  jobId: null,
  createdAt: "2026-12-27T12:00:00.000Z",
  ...patch,
});

test("markup adds the percent onto the company cost", () => {
  assert.equal(billedFromCost(100, 10), 110);
  assert.equal(billedFromCost(80, 15), 92);
  assert.equal(billedFromCost(50, 30), 65);
  assert.equal(billedFromCost(40, 12.5), 45);
  assert.equal(companyCost(0, 86, 0), 86);
  assert.equal(companyCost(80, 92, 15), 80);
});

test("financials split labor, parts, and purchase orders by the person who added them", () => {
  const books = companyBooks(
    [
      job({
        labor: [
          labor({ id: "blank", description: "", hours: 1, addedBy: "CK" }),
          labor({ id: "visit", description: "Diagnose", hours: 2, addedBy: "RH" }),
          labor({ id: "old", description: "Old work", hours: 1, addedBy: "" }),
        ],
        parts: [
          part({ id: "hose", partNumber: "HYD-20", description: "Hose", price: 86, addedBy: "RH" }),
          part({ id: "install", partNumber: "SEAL", description: "Seal", price: 40, addedBy: "HA" }),
        ],
      }),
    ],
    [],
    "months",
    now,
    [po({ creatorInitials: "" }), po({ id: "po-2", creatorInitials: "RH", price: 64 })],
    [
      { shortCode: "RH", name: "Richard H" },
      { shortCode: "HA", name: "Harrison" },
    ],
  );

  const richard = books.people.find((person) => person.code === "RH");
  const harrison = books.people.find((person) => person.code === "HA");
  const shop = books.people.find((person) => person.code === "shop");
  const unknown = books.people.find((person) => person.code === "unknown");
  assert.equal(richard?.name, "Richard H");
  assert.equal(richard?.hours, 2);
  assert.equal(richard?.labor, 270);
  assert.equal(richard?.parts, 86);
  assert.equal(richard?.purchaseOrders, 1);
  assert.equal(richard?.purchaseTotal, 64);
  assert.equal(harrison?.parts, 40);
  assert.equal(harrison?.labor, 0);
  assert.equal(shop?.purchaseOrders, 1);
  assert.equal(shop?.purchaseTotal, 86);
  assert.equal(shop?.labor, 0);
  assert.equal(unknown?.hours, 1);
  assert.equal(unknown?.labor, 135);
  assert.equal(books.people.some((person) => person.code === "CK"), false);
});

test("parts margin is billed price minus company cost", () => {
  const order: PartsOrder = {
    id: "parts-1",
    number: 12,
    companyName: "Harbor",
    phone: "",
    email: "",
    street: "",
    state: "",
    zip: "",
    contactName: "",
    contactPhone: "",
    truckMake: "",
    truckModel: "",
    truckSerial: "",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    lines: [
      { id: "seal", partNumber: "SEAL", description: "Seal", qty: 2, price: 50, cost: 30, markup: 20, supplier: "" },
      { id: "old", partNumber: "OLD", description: "Old", qty: 1, price: 10, cost: 0, markup: 0, supplier: "" },
    ],
    paymentType: "cash",
    paymentDetail: "cod",
    status: "ordered",
    createdAt: "2026-12-27T12:00:00.000Z",
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
  };
  const books = companyBooks([], [order], "months", now, [
    po({ price: 110, cost: 80, markup: 15 }),
    po({ id: "legacy", price: 40, cost: 0, markup: 0 }),
  ]);
  assert.equal(books.partsOnlyTotal, 110);
  assert.equal(books.partsOnlyCost, 70);
  assert.equal(books.poBilled, 150);
  assert.equal(books.poCost, 120);
  assert.equal(books.poCount, 2);
});
