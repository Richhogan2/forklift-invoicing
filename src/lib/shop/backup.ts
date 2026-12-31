import { MAX_HOURS, MAX_MONEY, MAX_NOTE, MAX_QTY, MAX_RATE } from "@/lib/shop/fields";
import {
  paymentDetailOf,
  paymentTypeOf,
  partsStatusOf,
  pmChecksOf,
  type Company,
  type Job,
  type JobStatus,
  type LaborLine,
  type PartLine,
  type PartsOrder,
  type PartsOrderLine,
  type DocLog,
  type PoStatus,
  type PurchaseOrder,
  type ShopDecision,
  type ShopSettings,
} from "@/lib/shop/types";

export type BackupDecision = ShopDecision & {
  payload: string;
  createdAt: string;
};

export type ShopBackup = {
  format: "bay-desk-backup";
  version: 1;
  exportedAt: string;
  shop: Omit<ShopSettings, never>;
  jobs: Job[];
  purchaseOrders: PurchaseOrder[];
  companies: Company[];
  partsOrders: PartsOrder[];
  decisions: BackupDecision[];
};

const MAX_JOBS = 5000;
const MAX_POS = 5000;
const MAX_COMPANIES = 5000;
const MAX_PARTS = 5000;
const MAX_LINES = 200;
const MAX_LOGS = 5000;
const MAX_DECISIONS = 5000;

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} is missing.`);
  return value as Record<string, unknown>;
}

function str(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

function capped(value: unknown, max: number): number {
  return Math.min(max, Math.max(0, num(value)));
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function id(value: unknown, label: string): string {
  const next = str(value, 80);
  if (!next) throw new Error(`${label} is missing an id.`);
  return next;
}

function when(value: unknown): string | null {
  if (value == null || value === "") return null;
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function code(value: unknown): string {
  return str(value, 4).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function jobStatus(value: unknown): JobStatus {
  return value === "pending" || value === "completed" || value === "void" ? value : "new";
}

function poStatus(value: unknown): PoStatus {
  return value === "closed" ? "closed" : "open";
}

function laborLine(value: unknown): LaborLine {
  const row = record(value, "Labor line");
  return {
    id: id(row.id, "Labor line"),
    description: str(row.description, MAX_NOTE),
    hours: capped(row.hours, MAX_HOURS),
    rate: capped(row.rate, MAX_RATE),
    addedBy: code(row.addedBy),
    addedAt: when(row.addedAt) ?? undefined,
  };
}

function partLine(value: unknown): PartLine {
  const row = record(value, "Part line");
  return {
    id: id(row.id, "Part line"),
    partNumber: str(row.partNumber, 80),
    description: str(row.description, 200),
    qty: capped(row.qty, MAX_QTY),
    price: capped(row.price, MAX_MONEY),
    addedBy: code(row.addedBy),
    noCharge: row.noCharge === true,
    taxable: row.taxable !== false,
  };
}

function docLogs(value: unknown): DocLog[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_LOGS) throw new Error("An update history in that file cannot be read.");
  return value.map((item) => {
    const row = record(item, "Update");
    return {
      id: id(row.id, "Update"),
      person: str(row.person, 80),
      initials: code(row.initials),
      action: row.action === "Created" ? "Created" : "Updated",
      at: when(row.at) ?? new Date().toISOString(),
    };
  });
}

function signature(value: unknown): string | null {
  if (value == null || value === "") return null;
  const next = String(value);
  if (!next.startsWith("data:image/") || next.length > 500_000) return null;
  return next;
}

export function buildBackup(
  settings: ShopSettings,
  jobs: Job[],
  purchaseOrders: PurchaseOrder[],
  companies: Company[],
  partsOrders: PartsOrder[],
  decisions: BackupDecision[] = [],
): ShopBackup {
  return {
    format: "bay-desk-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    shop: { ...settings },
    jobs,
    purchaseOrders,
    companies,
    partsOrders,
    decisions,
  };
}

export function parseBackup(value: unknown): ShopBackup {
  const body = record(value, "Backup");
  if (body.format !== "bay-desk-backup" || body.version !== 1) {
    throw new Error("That file is not a shop backup.");
  }
  const shop = record(body.shop, "Shop");
  if (!Array.isArray(body.jobs) || body.jobs.length > MAX_JOBS) throw new Error("Work orders in that file cannot be read.");
  if (!Array.isArray(body.purchaseOrders) || body.purchaseOrders.length > MAX_POS) {
    throw new Error("Purchase orders in that file cannot be read.");
  }

  const jobs: Job[] = body.jobs.map((item) => {
    const row = record(item, "Work order");
    const labor = Array.isArray(row.labor) ? row.labor.slice(0, MAX_LINES).map(laborLine) : [];
    const parts = Array.isArray(row.parts) ? row.parts.slice(0, MAX_LINES).map(partLine) : [];
    const createdAt = when(row.createdAt) ?? new Date().toISOString();
    const status = jobStatus(row.status);
    const signed = signature(row.signature);
    return {
      id: id(row.id, "Work order"),
      number: Math.max(1, Math.round(num(row.number))),
      creatorInitials: code(row.creatorInitials),
      customerName: str(row.customerName, 120),
      company: str(row.company, 120),
      phone: str(row.phone, 40),
      email: str(row.email, 120),
      street: str(row.street, 160),
      city: str(row.city, 80),
      state: str(row.state, 40),
      zip: str(row.zip, 20),
      contactPhone: str(row.contactPhone, 40),
      truckMake: str(row.truckMake, 80),
      truckModel: str(row.truckModel, 80),
      truckSerial: str(row.truckSerial, 80),
      truckSubId: str(row.truckSubId, 80),
      truckMast: str(row.truckMast, 80),
      truckEngineMake: str(row.truckEngineMake, 80),
      truckEngineSize: str(row.truckEngineSize, 80),
      orderType: row.orderType === "pm" ? "pm" : "repair",
      pmPlan: row.orderType === "pm" && (row.pmPlan === "lpg" || row.pmPlan === "electric" || row.pmPlan === "pallet") ? row.pmPlan : null,
      pmAmount: capped(row.pmAmount, MAX_MONEY),
      pmChecks: pmChecksOf(row.pmChecks),
      description: str(row.description, 2000),
      workNotes: str(row.workNotes, 4000),
      status,
      createdAt,
      startedAt: when(row.startedAt) ?? (status === "new" ? null : createdAt),
      completedAt: status === "completed" ? (when(row.completedAt) ?? createdAt) : null,
      labor,
      parts,
      taxPercent: Math.min(100, Math.max(0, num(row.taxPercent))),
      signature: signed,
      signerName: str(row.signerName, 80),
      signedAt: signed || status === "completed" ? when(row.signedAt) : null,
      qbSentAt: when(row.qbSentAt),
      qbSentHash: str(row.qbSentHash, 32) || null,
      paidAt: when(row.paidAt),
      assignedUserId: str(row.assignedUserId, 80),
      assignedName: str(row.assignedName, 80),
      linkedBy: code(row.linkedBy),
    };
  });

  const jobIds = new Set<string>();
  const jobNumbers = new Set<string>();
  for (const job of jobs) {
    const key = `${job.creatorInitials}:${job.number}`;
    if (jobIds.has(job.id) || jobNumbers.has(key)) {
      throw new Error("That backup has two work orders with the same number.");
    }
    jobIds.add(job.id);
    jobNumbers.add(key);
    const lineIds = new Set<string>();
    for (const line of [...job.labor, ...job.parts]) {
      if (lineIds.has(line.id)) throw new Error("That backup has two invoice lines with the same id.");
      lineIds.add(line.id);
    }
  }
  const purchaseOrders: PurchaseOrder[] = body.purchaseOrders.map((item) => {
    const row = record(item, "Purchase order");
    const jobId = str(row.jobId, 80);
    return {
      id: id(row.id, "Purchase order"),
      number: Math.max(1, Math.round(num(row.number))),
      creatorInitials: code(row.creatorInitials),
      description: str(row.description, 2000),
      price: capped(row.price, MAX_MONEY),
      cost: capped(row.cost, MAX_MONEY),
      markup: capped(row.markup, 1000),
      status: poStatus(row.status),
      jobId: jobId && jobIds.has(jobId) ? jobId : null,
      createdAt: when(row.createdAt) ?? new Date().toISOString(),
      log: docLogs(row.log),
    };
  });
  const poIds = new Set<string>();
  const poNumbers = new Set<string>();
  for (const po of purchaseOrders) {
    const key = `${po.creatorInitials}:${po.number}`;
    if (poIds.has(po.id) || poNumbers.has(key)) {
      throw new Error("That backup has two purchase orders with the same number.");
    }
    poIds.add(po.id);
    poNumbers.add(key);
    const logIds = new Set<string>();
    for (const entry of po.log ?? []) {
      if (logIds.has(entry.id)) throw new Error("That backup has two updates with the same id.");
      logIds.add(entry.id);
    }
  }

  const highestJob = jobs.reduce((max, job) => Math.max(max, job.number), 1000);
  const highestPo = purchaseOrders.reduce((max, po) => Math.max(max, po.number), 1049);
  const companies = companyRecords(body.companies);
  const partsOrders = partsOrderRecords(body.partsOrders);
  takenUpdateIds(purchaseOrders, partsOrders);
  return {
    format: "bay-desk-backup",
    version: 1,
    exportedAt: when(body.exportedAt) ?? new Date().toISOString(),
    shop: {
      shopName: str(shop.shopName, 80),
      shopPhone: str(shop.shopPhone, 40),
      shopEmail: str(shop.shopEmail, 120),
      laborRate: Math.max(0, num(shop.laborRate) || 135),
      taxPercent: Math.min(100, Math.max(0, num(shop.taxPercent))),
      nextNumber: Math.max(1001, Math.round(num(shop.nextNumber)), highestJob + 1),
      nextPo: Math.max(1050, Math.round(num(shop.nextPo)), highestPo + 1),
      docPrefix: str(shop.docPrefix, 6),
    },
    jobs,
    purchaseOrders,
    companies,
    partsOrders,
    decisions: decisionRecords(body.decisions),
  };
}

function takenUpdateIds(purchaseOrders: PurchaseOrder[], partsOrders: PartsOrder[]): void {
  const ids = new Set<string>();
  for (const entry of [...purchaseOrders.flatMap((order) => order.log ?? []), ...partsOrders.flatMap((order) => order.log ?? [])]) {
    if (ids.has(entry.id)) throw new Error("That backup has two updates with the same id.");
    ids.add(entry.id);
  }
}

function companyRecords(value: unknown): Company[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_COMPANIES) {
    throw new Error("Companies in that file cannot be read.");
  }
  const companies: Company[] = value.map((item) => {
    const row = record(item, "Company");
    const name = str(row.name, 120);
    if (!name) throw new Error("A company in that file is missing a name.");
    return {
      id: id(row.id, "Company"),
      name,
      phone: str(row.phone, 40),
      email: str(row.email, 160),
      street: str(row.street, 160),
      city: str(row.city, 80),
      state: str(row.state, 40),
      zip: str(row.zip, 20),
      contactName: str(row.contactName, 120),
      contactPhone: str(row.contactPhone, 40),
      createdAt: when(row.createdAt) ?? new Date().toISOString(),
    };
  });
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const company of companies) {
    const key = company.name.toLowerCase();
    if (ids.has(company.id) || names.has(key)) throw new Error("That backup has two companies with the same name.");
    ids.add(company.id);
    names.add(key);
  }
  return companies;
}

function partsOrderRecords(value: unknown): PartsOrder[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_PARTS) {
    throw new Error("Parts orders in that file cannot be read.");
  }
  const orders: PartsOrder[] = value.map((item) => {
    const row = record(item, "Parts order");
    const companyName = str(row.companyName, 120);
    const lines = partsLines(row);
    if (!companyName || lines.length === 0) throw new Error("A parts order in that file is incomplete.");
    return {
      id: id(row.id, "Parts order"),
      number: Math.max(1, Math.round(num(row.number))),
      companyName,
      phone: str(row.phone, 40),
      email: str(row.email, 160),
      street: str(row.street, 160),
      city: str(row.city, 80),
      state: str(row.state, 40),
      zip: str(row.zip, 20),
      contactName: str(row.contactName, 120),
      contactPhone: str(row.contactPhone, 40),
      truckMake: str(row.truckMake, 80),
      truckModel: str(row.truckModel, 80),
      truckSerial: str(row.truckSerial, 80),
      truckSubId: str(row.truckSubId, 80),
      truckMast: str(row.truckMast, 80),
      truckEngineMake: str(row.truckEngineMake, 80),
      truckEngineSize: str(row.truckEngineSize, 80),
      lines,
      paymentType: paymentTypeOf(row.paymentType),
      paymentDetail: paymentDetailOf(row.paymentDetail),
      status: partsStatusOf(row.status),
      createdAt: when(row.createdAt) ?? new Date().toISOString(),
      qbSentAt: when(row.qbSentAt),
      qbSentHash: str(row.qbSentHash, 32) || null,
      paidAt: when(row.paidAt),
      creatorInitials: code(row.creatorInitials),
      log: docLogs(row.log),
    };
  });
  const ids = new Set<string>();
  const numbers = new Set<number>();
  for (const order of orders) {
    if (ids.has(order.id) || numbers.has(order.number)) {
      throw new Error("That backup has two parts orders with the same number.");
    }
    ids.add(order.id);
    numbers.add(order.number);
    const logIds = new Set<string>();
    for (const entry of order.log ?? []) {
      if (logIds.has(entry.id)) throw new Error("That backup has two updates with the same id.");
      logIds.add(entry.id);
    }
  }
  return orders;
}

function decisionRecords(value: unknown): BackupDecision[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_DECISIONS) throw new Error("Decisions in that file cannot be read.");
  const decisions: BackupDecision[] = value.map((item) => {
    const row = record(item, "Decision");
    const status = row.status === "phone" || row.status === "shop" || row.status === "done" ? row.status : "open";
    return {
      id: id(row.id, "Decision"),
      userId: str(row.userId, 80),
      person: str(row.person, 80),
      docKind: row.docKind === "po" ? "po" : "job",
      docId: str(row.docId, 80),
      docLabel: str(row.docLabel, 80),
      place: str(row.place, 80),
      summary: str(row.summary, 300),
      phoneText: str(row.phoneText, 300),
      shopText: str(row.shopText, 300),
      status,
      allowPhone: row.allowPhone === true,
      opId: str(row.opId, 80),
      payload: str(row.payload, 12_000),
      createdAt: when(row.createdAt) ?? new Date().toISOString(),
    };
  });
  const ids = new Set<string>();
  const ops = new Set<string>();
  for (const decision of decisions) {
    if (ids.has(decision.id)) throw new Error("That backup has two decisions with the same id.");
    ids.add(decision.id);
    if (decision.opId && ops.has(decision.opId)) throw new Error("That backup has two decisions for the same change.");
    if (decision.opId) ops.add(decision.opId);
  }
  return decisions;
}

function partsLines(row: Record<string, unknown>): PartsOrderLine[] {
  if (Array.isArray(row.lines)) {
    if (row.lines.length > 200) throw new Error("A parts order in that file has too many parts.");
    const lines = row.lines.map((item) => {
      const line = record(item, "Part");
      const description = str(line.description, 200);
      if (!description) throw new Error("A parts order in that file is incomplete.");
      return {
        id: id(line.id, "Part"),
        partNumber: str(line.partNumber, 80),
        description,
        qty: Math.max(0.01, capped(line.qty, MAX_QTY) || 1),
        price: capped(line.price, MAX_MONEY),
        cost: capped(line.cost, MAX_MONEY),
        markup: capped(line.markup, 1000),
        supplier: str(line.supplier, 120),
      };
    });
    const lineIds = new Set<string>();
    for (const line of lines) {
      if (lineIds.has(line.id)) throw new Error("A parts order in that file has two parts with the same id.");
      lineIds.add(line.id);
    }
    return lines;
  }
  const description = str(row.partDescription, 200);
  if (!description) return [];
  return [
    {
      id: `${id(row.id, "Parts order")}-line`,
      partNumber: str(row.partNumber, 80),
      description,
      qty: 1,
      price: capped(row.partPrice, MAX_MONEY),
      cost: capped(row.partCost, MAX_MONEY),
      markup: capped(row.partMarkup, 1000),
      supplier: str(row.supplier, 120),
    },
  ];
}
