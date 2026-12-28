import assert from "node:assert/strict";
import test from "node:test";
import { addressBook, serviceArea } from "./service-area.ts";
import type { Company, Job, PartsOrder } from "./types.ts";

function job(patch: Partial<Job>): Job {
  return {
    id: "job",
    number: 1,
    creatorInitials: "RH",
    customerName: "Pat",
    company: "Harbor",
    phone: "",
    email: "",
    street: "1 Dock St",
    state: "RI",
    zip: "02903",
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
    createdAt: "2026-12-01T12:00:00.000Z",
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

function company(name: string, state: string, zip: string): Company {
  return {
    id: name,
    name,
    phone: "",
    email: "",
    street: "1 Main",
    state,
    zip,
    contactName: "",
    contactPhone: "",
    createdAt: "2026-12-01T12:00:00.000Z",
  };
}

test("service area ranks ZIP codes by visits and can split invoices from parts", () => {
  const jobs = [
    job({ id: "a", company: "Harbor", zip: "02903", state: "Rhode Island" }),
    job({ id: "b", company: "Harbor", zip: "02903", state: "RI" }),
    job({ id: "c", company: "Bay", zip: "02860", state: "RI" }),
    job({ id: "d", company: "Saved Co", zip: "", state: "" }),
  ];
  const companies = [company("Saved Co", "MA", "02110"), company("Quiet Yard", "CT", "06103")];
  const orders = [
    {
      id: "parts",
      number: 4,
      companyName: "Bay",
      phone: "",
      email: "",
      street: "",
      state: "RI",
      zip: "02860",
      contactName: "",
      contactPhone: "",
      truckMake: "",
      truckModel: "",
      truckSerial: "",
      truckSubId: "",
      truckMast: "",
      truckEngineMake: "",
      truckEngineSize: "",
      supplier: "",
      lines: [],
      paymentType: "cash",
      paymentDetail: "cod",
      status: "ordered",
      createdAt: "2026-12-02T12:00:00.000Z",
      qbSentAt: null,
      qbSentHash: null,
      paidAt: null,
    } satisfies PartsOrder,
  ];
  const area = serviceArea(jobs, companies, orders);
  const harbor = area.spots.find((spot) => spot.zip === "02903");
  assert.equal(harbor?.customers, 1);
  assert.equal(harbor?.visits, 2);
  assert.equal(harbor?.lat != null, true);
  const bay = area.spots.find((spot) => spot.zip === "02860");
  assert.equal(bay?.visits, 2);
  assert.equal(area.spots.some((spot) => spot.zip === "06103"), false);
  const saved = area.spots.find((spot) => spot.zip === "02110");
  assert.equal(saved?.visits, 1);
  assert.equal(area.unplaced, 0);

  const invoices = serviceArea(jobs, companies, orders, "invoices");
  assert.equal(invoices.spots.find((spot) => spot.zip === "02860")?.visits, 1);
  assert.equal(invoices.spots.find((spot) => spot.zip === "02903")?.visits, 2);
  const parts = serviceArea(jobs, companies, orders, "parts");
  assert.equal(parts.spots.length, 1);
  assert.equal(parts.spots[0]?.zip, "02860");
  assert.equal(parts.spots[0]?.visits, 1);
});

test("address book plots every saved company, even with no invoice", () => {
  const companies = [
    company("Quiet Yard", "CT", "06103"),
    company("Harbor", "RI", "02903"),
    company("No Place", "", ""),
    company("Harbor", "RI", "02903"),
  ];
  const book = addressBook(companies);
  assert.equal(book.spots.find((spot) => spot.zip === "06103")?.customers, 1);
  assert.equal(book.spots.find((spot) => spot.zip === "02903")?.customers, 1);
  assert.equal(book.spots.find((spot) => spot.zip === "02903")?.visits, 1);
  assert.equal(book.unplaced, 1);
  assert.equal(book.spots.reduce((sum, spot) => sum + spot.customers, 0), 2);
});
