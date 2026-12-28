import assert from "node:assert/strict";
import test from "node:test";
import { filterPartsOrders } from "./parts-search.ts";
import type { PartsOrder, PartsStatus, PaymentDetail, PaymentType } from "./types.ts";

const orders = [
  sample("harbor", "Sample Harbor Lift", "Sam Harbor", "401-555-0101", "not_ordered", ["Mast chain", "Chain pin"]),
  sample("bay", "Sample Bay Forklift", "Pat Bay", "508-555-0102", "not_ordered", ["Oil filter"]),
  sample("yard", "Sample Providence Yard", "Chris Yard", "401-555-0103", "ordered", ["Brake shoe", "Return spring", "Hardware kit"]),
  sample("hartford", "Sample Hartford Plant", "Casey Hartford", "860-555-0106", "in_store", ["Seat belt"]),
  sample("pawtucket", "Sample Pawtucket Works", "Morgan Works", "401-555-0110", "picked_up", ["Drive wheel", "Wheel nut"]),
  sample("quay", "North Quay Repair", "Nina Quay", "401-555-0201", "not_ordered", ["Hydraulic hose"]),
  sample("east", "East Side Logistics", "Evan Side", "617-555-0202", "ordered", ["Air filter", "Filter gasket"]),
  sample("black", "Blackstone Warehouse", "Blair Stone", "401-555-0203", "in_store", ["Horn switch"]),
  sample("seek", "Seekonk Materials", "Reese Seek", "508-555-0204", "picked_up", ["Charger cord", "Cord end"]),
  sample("lincoln", "Lincoln Mill Supply", "Lane Mill", "401-555-0205", "not_ordered", ["Contactor tip"]),
];

function sample(
  id: string,
  companyName: string,
  contactName: string,
  phone: string,
  status: PartsStatus,
  descriptions: string[],
): PartsOrder {
  return {
    id,
    number: 1001,
    companyName,
    phone,
    email: "desk@sample.test",
    street: "1 Shop St",
    state: "RI",
    zip: "02860",
    contactName,
    contactPhone: phone,
    truckMake: "Clark",
    truckModel: "C25",
    truckSerial: id,
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    lines: descriptions.map((description, index) => ({
      id: `${id}-${index}`,
      partNumber: `P${index}`,
      description,
      qty: 1,
      price: 10,
      cost: 10,
      markup: 0,
      supplier: "",
    })),
    paymentType: "cash" as PaymentType,
    paymentDetail: "cod" as PaymentDetail,
    status,
    createdAt: "2026-12-04T12:00:00.000Z",
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
  };
}

test("parts orders can be viewed by status, company, contact, and phone", () => {
  assert.equal(orders.length, 10);
  assert.equal(filterPartsOrders(orders, "", "", "", "not_ordered").length, 4);
  assert.equal(filterPartsOrders(orders, "", "", "", "ordered").length, 2);
  assert.equal(filterPartsOrders(orders, "", "", "", "in_store").length, 2);
  assert.equal(filterPartsOrders(orders, "", "", "", "picked_up").length, 2);
  assert.equal(filterPartsOrders(orders, "", "", "", "all").length, 10);

  const harbor = filterPartsOrders(orders, "harbor", "", "", "all");
  assert.equal(harbor.length, 1);
  assert.deepEqual(
    harbor[0].lines.map((line) => line.description),
    ["Mast chain", "Chain pin"],
  );

  assert.deepEqual(
    filterPartsOrders(orders, "", "reese", "", "picked_up").map((order) => order.companyName),
    ["Seekonk Materials"],
  );
  assert.deepEqual(
    filterPartsOrders(orders, "", "", "617", "ordered").map((order) => order.companyName),
    ["East Side Logistics"],
  );
  assert.equal(filterPartsOrders(orders, "harbor", "", "", "ordered").length, 0);
  assert.equal(filterPartsOrders(orders, "", "", "1", "all").length, 10);
});
