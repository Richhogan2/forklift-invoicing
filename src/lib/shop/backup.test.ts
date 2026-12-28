import assert from "node:assert/strict";
import test from "node:test";
import { parseBackup } from "./backup.ts";

const paragraph = "Replaced the mast hose, bled the lines, and tested the lift through a full cycle. Customer will call if it drifts again.";

function file(extra: Record<string, unknown> = {}): {
  format: string;
  version: number;
  exportedAt: string;
  shop: Record<string, unknown>;
  jobs: Record<string, unknown>[];
  purchaseOrders: Record<string, unknown>[];
  companies: Record<string, unknown>[];
  partsOrders: Record<string, unknown>[];
  decisions?: Record<string, unknown>[];
} {
  return {
    format: "bay-desk-backup",
    version: 1,
    exportedAt: "2026-12-27T12:00:00.000Z",
    shop: {
      shopName: "Bay",
      shopPhone: "401-555-0100",
      shopEmail: "shop@example.com",
      laborRate: 135,
      taxPercent: 7,
      nextNumber: 1002,
      nextPo: 1051,
      docPrefix: "BAY",
    },
    jobs: [
      {
        id: "job-1",
        number: 1001,
        creatorInitials: "RH",
        customerName: "Alex",
        company: "Harbor Lift",
        phone: "401-555-1000",
        email: "alex@example.com",
        street: "10 Industrial Way",
        state: "RI",
        zip: "02865",
        contactPhone: "",
        truckMake: "Toyota",
        truckModel: "8FGCU25",
        truckSerial: "82345",
        truckSubId: "",
        truckMast: "",
        truckEngineMake: "",
        truckEngineSize: "",
        orderType: "repair",
        description: "Hose leak",
        workNotes: paragraph,
        status: "pending",
        createdAt: "2026-12-01T12:00:00.000Z",
        labor: [{ id: "labor-1", description: paragraph, hours: 2, rate: 135, addedBy: "RH" }],
        parts: [{ id: "part-1", partNumber: "H-10", description: "Hose", qty: 1, price: 80, addedBy: "AL" }],
        taxPercent: 7,
      },
    ],
    purchaseOrders: [
      {
        id: "po-1",
        number: 1050,
        creatorInitials: "RH",
        description: "Hose",
        price: 115,
        cost: 100,
        markup: 15,
        status: "open",
        jobId: "job-1",
        createdAt: "2026-12-02T12:00:00.000Z",
        log: [{ id: "log-po", person: "Rich", initials: "RH", action: "Updated", at: "2026-12-02T13:00:00.000Z" }],
      },
    ],
    companies: [
      {
        id: "co-1",
        name: "Harbor Lift",
        phone: "401-555-1000",
        email: "",
        street: "10 Industrial Way",
        state: "RI",
        zip: "02865",
        contactName: "Alex",
        contactPhone: "",
        createdAt: "2026-12-01T12:00:00.000Z",
      },
    ],
    partsOrders: [
      {
        id: "parts-1",
        number: 1,
        companyName: "Harbor Lift",
        phone: "",
        email: "",
        street: "",
        state: "RI",
        zip: "",
        contactName: "",
        contactPhone: "",
        lines: [{ id: "line-1", partNumber: "H-10", description: "Hose", qty: 1, price: 120, cost: 100, markup: 20, supplier: "TVH" }],
        paymentType: "cc",
        paymentDetail: "net30",
        status: "ordered",
        createdAt: "2026-12-03T12:00:00.000Z",
        log: [{ id: "log-parts", person: "Alex", initials: "AL", action: "Created", at: "2026-12-03T12:00:00.000Z" }],
      },
    ],
    decisions: [
      {
        id: "decision-1",
        userId: "old-tech",
        person: "Alex",
        docKind: "job",
        docId: "job-1",
        docLabel: "RH-1001",
        place: "Notes",
        summary: "Notes differ",
        phoneText: "phone copy",
        shopText: "shop copy",
        status: "open",
        allowPhone: true,
        opId: "op-1",
        payload: "{\"kind\":\"notes\"}",
        createdAt: "2026-12-04T12:00:00.000Z",
      },
    ],
    ...extra,
  };
}

test("a backup keeps the shop work and history, not a login", () => {
  const backup = parseBackup(file());
  assert.equal(backup.jobs[0]?.labor[0]?.description, paragraph);
  assert.equal(backup.jobs[0]?.labor[0]?.addedBy, "RH");
  assert.equal(backup.jobs[0]?.parts[0]?.addedBy, "AL");
  assert.equal(backup.purchaseOrders[0]?.cost, 100);
  assert.equal(backup.purchaseOrders[0]?.markup, 15);
  assert.equal(backup.purchaseOrders[0]?.log?.[0]?.person, "Rich");
  assert.equal(backup.partsOrders[0]?.lines[0]?.cost, 100);
  assert.equal(backup.partsOrders[0]?.lines[0]?.price, 120);
  assert.equal(backup.partsOrders[0]?.lines[0]?.supplier, "TVH");
  assert.equal(backup.decisions[0]?.payload, "{\"kind\":\"notes\"}");
  assert.equal(backup.companies[0]?.name, "Harbor Lift");
  assert.equal("users" in backup, false);
  assert.equal("password" in backup, false);
});

test("an older backup without history still restores", () => {
  const older = file();
  const po = { ...older.purchaseOrders[0] };
  const parts = { ...older.partsOrders[0] };
  delete po.log;
  delete parts.log;
  older.purchaseOrders = [po];
  older.partsOrders = [parts];
  delete older.decisions;
  const backup = parseBackup(older);
  assert.deepEqual(backup.decisions, []);
  assert.deepEqual(backup.purchaseOrders[0]?.log, []);
  assert.deepEqual(backup.partsOrders[0]?.log, []);
});
