import assert from "node:assert/strict";
import test from "node:test";
import { companyDetails, companyList, companyStates, companyTrucks, filterCompanies } from "./company-search.ts";
import type { Company, Job, PartsOrder } from "./types.ts";

const samples: Company[] = [
  company("Sample Harbor Lift", "RI", "Sam Harbor"),
  company("Sample Bay Forklift", "MA", "Pat Bay"),
  company("Sample Providence Yard", "RI", "Chris Yard"),
  company("Sample Newport Service", "RI", "Jo Newport"),
  company("Sample Worcester Trucks", "MA", "Lee Worcester"),
  company("Sample Hartford Plant", "CT", "Casey Hartford"),
  company("Sample Cranston Dock", "RI", "Riley Dock"),
  company("Sample Fall River Shop", "MA", "Avery River"),
  company("Sample Warwick Fleet", "RI", "Jordan Fleet"),
  company("Sample Pawtucket Works", "RI", "Morgan Works"),
];

function company(name: string, state: string, contactName: string): Company {
  return {
    id: name,
    name,
    phone: "401-555-0100",
    email: "desk@sample.test",
    street: "10 Waterman Ave",
    state,
    zip: "02860",
    contactName,
    contactPhone: "401-555-1100",
    createdAt: "2026-12-01T12:00:00.000Z",
  };
}

function job(name: string, state: string, number: number): Job {
  return {
    id: `job-${number}`,
    number,
    customerName: "Job Contact",
    company: name,
    phone: "401-555-0199",
    email: "job@sample.test",
    street: "1 Job St",
    state,
    zip: "02903",
    contactPhone: "401-555-1199",
    truckMake: "Clark",
    truckModel: "C25",
    truckSerial: `SN${number}`,
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    orderType: "repair",
    pmPlan: null,
    pmChecks: {},
    description: "Lift repair",
    workNotes: "",
    creatorInitials: "",
    status: "new",
    createdAt: "2026-12-02T12:00:00.000Z",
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
    assignedUserId: "",
    assignedName: "",
  };
}

function partsOrder(name: string, state: string): PartsOrder {
  return {
    id: `po-${name}`,
    number: 1001,
    companyName: name,
    phone: "860-555-0106",
    email: "parts@sample.test",
    street: "30 Asylum Ave",
    state,
    zip: "06103",
    contactName: "Parts Desk",
    contactPhone: "860-555-1106",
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
    status: "not_ordered",
    createdAt: "2026-12-03T12:00:00.000Z",
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
  };
}

test("name search finds the sample companies", () => {
  const list = companyList([], samples, []);
  assert.equal(list.length, 10);
  assert.deepEqual(
    filterCompanies(list, "name", "harbor").map((company) => company.name),
    ["Sample Harbor Lift"],
  );
  assert.deepEqual(
    filterCompanies(list, "state", "ct").map((company) => company.name),
    ["Sample Hartford Plant"],
  );
  assert.deepEqual(
    filterCompanies(list, "contact", "sam").map((company) => company.name),
    ["Sample Harbor Lift"],
  );
  assert.equal(filterCompanies(list, "name", "sample").length, 10);
  assert.equal(filterCompanies(list, "state", "ma").length, 3);
  assert.equal(filterCompanies(list, "name", "missing").length, 0);
});

test("a saved company with no invoices still opens with its contact", () => {
  const [harbor] = filterCompanies(companyList([], samples, []), "name", "harbor");
  const details = companyDetails(harbor);
  assert.equal(details.phone, "401-555-0100");
  assert.equal(details.email, "desk@sample.test");
  assert.equal(details.address, "10 Waterman Ave, RI, 02860");
  assert.deepEqual(details.contacts, [{ name: "Sam Harbor", phone: "401-555-1100" }]);
  assert.equal(details.jobs.length, 0);
});

test("work orders and parts orders join the same company and stay visible", () => {
  const list = companyList(
    [job("Sample Harbor Lift", "MA", 1001), job("Job Only Yard", "RI", 1002)],
    samples,
    [partsOrder("Parts Only Plant", "CT")],
  );
  const harbor = list.find((company) => company.name === "Sample Harbor Lift");
  assert.ok(harbor);
  assert.equal(harbor.jobs.length, 1);
  assert.equal(companyStates(harbor), "RI, MA");
  assert.equal(companyDetails(harbor).jobs.length, 1);
  assert.equal(companyDetails(harbor).contacts[0]?.name, "Sam Harbor");
  assert.ok(list.some((company) => company.name === "Job Only Yard"));
  const partsOnly = list.find((company) => company.name === "Parts Only Plant");
  assert.ok(partsOnly);
  assert.equal(companyDetails(partsOnly).phone, "860-555-0106");
  assert.equal(companyDetails(partsOnly).contacts[0]?.name, "Parts Desk");
});

test("a second truck stays on the same company", () => {
  const first = job("North Quay Repair", "RI", 1001);
  first.truckMake = "Mitsubishi";
  first.truckModel = "FG25";
  first.truckSerial = "MT-4410";
  const second = job("North Quay Repair", "RI", 1002);
  second.truckMake = "Toyota";
  second.truckModel = "8FGU25";
  second.truckSerial = "TY-9000";
  const list = companyList([first, second], [company("North Quay Repair", "RI", "Nina Quay")], []);
  assert.equal(list.length, 1);
  assert.deepEqual(
    companyTrucks(list[0]).map((truck) => truck.serial),
    ["MT-4410", "TY-9000"],
  );
});
