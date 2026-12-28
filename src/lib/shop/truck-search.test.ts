import assert from "node:assert/strict";
import test from "node:test";
import { filterTrucks, truckDetails, truckList } from "./truck-search.ts";
import type { Job, PartsOrder } from "./types.ts";

const fleet = [
  truck("Clark", "C25", "CL-1001", "Sample Harbor Lift"),
  truck("Toyota", "8FGU25", "TY-2204", "Sample Bay Forklift"),
  truck("Yale", "GLP050", "YL-3340", "Sample Providence Yard"),
  truck("Hyster", "H50", "HY-7781", "Sample Hartford Plant"),
  truck("Crown", "FC5200", "CR-9055", "Sample Pawtucket Works"),
  truck("Mitsubishi", "FG25", "MT-4410", "North Quay Repair"),
  truck("Caterpillar", "2C5000", "CT-8821", "East Side Logistics"),
  truck("Komatsu", "FG25T", "KM-2290", "Blackstone Warehouse"),
  truck("Raymond", "7400", "RY-6612", "Seekonk Materials"),
  truck("Linde", "H20", "LN-1508", "Lincoln Mill Supply"),
  truck("Nissan", "PJ02", "NS-2201", "Sample Harbor Lift"),
  truck("Doosan", "G25", "DN-4412", "Sample Bay Forklift"),
  truck("Jungheinrich", "EFG", "JH-1180", "Sample Providence Yard"),
  truck("Bobcat", "B20", "BB-3304", "Sample Hartford Plant"),
  truck("UniCarriers", "PF50", "UC-7720", "Sample Pawtucket Works"),
];

function truck(make: string, model: string, serial: string, company: string): Job {
  return {
    id: serial,
    number: 1,
    customerName: "Contact",
    company,
    phone: "401-555-0100",
    email: "desk@sample.test",
    street: "1 Shop St",
    state: "RI",
    zip: "02860",
    contactPhone: "401-555-1100",
    truckMake: make,
    truckModel: model,
    truckSerial: serial,
    truckSubId: "SUB-1",
    truckMast: "MST-1",
    truckEngineMake: make,
    truckEngineSize: "2.4L",
    orderType: "repair",
    pmPlan: null,
    pmChecks: {},
    description: "Sample",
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

function partsOnly(): PartsOrder {
  return {
    id: "parts-truck",
    number: 1002,
    companyName: "Parts Only Plant",
    phone: "860-555-0106",
    email: "parts@sample.test",
    street: "30 Asylum Ave",
    state: "CT",
    zip: "06103",
    contactName: "Parts Desk",
    contactPhone: "860-555-1106",
    truckMake: "Nissan",
    truckModel: "P1F2",
    truckSerial: "NS-300",
    truckSubId: "SUB-P",
    truckMast: "MST-P",
    truckEngineMake: "Nissan",
    truckEngineSize: "2.0L",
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

test("make, model, and serial each search on their own", () => {
  const list = truckList(fleet, []);
  assert.equal(list.length, 15);
  assert.deepEqual(
    filterTrucks(list, "make", "clark").map((item) => item.serial),
    ["CL-1001"],
  );
  assert.deepEqual(
    filterTrucks(list, "model", "h50").map((item) => item.make),
    ["Hyster"],
  );
  assert.deepEqual(
    filterTrucks(list, "serial", "cr-9055").map((item) => item.model),
    ["FC5200"],
  );
  for (const item of list) {
    assert.deepEqual(
      filterTrucks(list, "serial", item.serial).map((found) => found.serial),
      [item.serial],
    );
  }
  assert.equal(filterTrucks(list, "make", "missing").length, 0);
  assert.equal(filterTrucks(list, "model", "").length, 15);
});

test("a truck that is only on a parts order can still be opened", () => {
  const [nissan] = filterTrucks(truckList([], [partsOnly()]), "serial", "NS-300");
  const details = truckDetails(nissan);
  assert.equal(details.jobs.length, 0);
  assert.equal(details.partsOrders.length, 1);
  assert.deepEqual(details.companies, ["Parts Only Plant"]);
  assert.equal(details.engineMake, "Nissan");
  assert.equal(details.subId, "SUB-P");
});
