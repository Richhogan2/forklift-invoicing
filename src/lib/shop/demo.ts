import type { ShopMember } from "@/lib/shop/api";
import type { Company, Job, PartsOrder, PurchaseOrder, ShopDecision, ShopSettings } from "@/lib/shop/types";

const FLAG = "service-desk-demo";
const DATA = "service-desk-demo-data";

export type DemoBoard = {
  settings: ShopSettings;
  jobs: Job[];
  purchaseOrders: PurchaseOrder[];
  companies: Company[];
  partsOrders: PartsOrder[];
  decisions: ShopDecision[];
  members: ShopMember[];
  inviteCode: string;
};

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function demoSeed(): DemoBoard {
  const company: Company = {
    id: "demo-co-harbor",
    name: "Harbor Lift",
    phone: "401-555-0148",
    email: "parts@harborlift.example",
    street: "10 Industrial Way",
    state: "RI",
    zip: "02865",
    contactName: "Alex Rivera",
    contactPhone: "401-555-0172",
    createdAt: daysAgo(20),
  };
  const job: Job = {
    id: "demo-job-open",
    number: 1001,
    creatorInitials: "DM",
    customerName: "Alex Rivera",
    company: company.name,
    phone: company.phone,
    email: company.email,
    street: company.street,
    state: company.state,
    zip: company.zip,
    contactPhone: company.contactPhone,
    truckMake: "Toyota",
    truckModel: "8FGCU25",
    truckSerial: "82345",
    truckSubId: "",
    truckMast: "3-stage",
    truckEngineMake: "Toyota",
    truckEngineSize: "LPG",
    orderType: "repair",
    pmPlan: null,
    pmChecks: {},
    description: "Mast chain slack and a hydraulic weep at the carriage.",
    workNotes: "Arrived and found the carriage hose wet at the fitting. Tightened the fitting and set the chain slack. The truck lifted clean after the repair. Customer will call if it weeps again.",
    status: "pending",
    createdAt: daysAgo(1),
    startedAt: daysAgo(1),
    completedAt: null,
    labor: [{ id: "demo-labor-1", description: "On-site chain and hose repair.", hours: 2, rate: 135, addedBy: "DM" }],
    parts: [{ id: "demo-part-1", partNumber: "HOSE-12", description: "Carriage hose", qty: 1, price: 48, addedBy: "DM" }],
    taxPercent: 7,
    signature: null,
    signerName: "",
    signedAt: null,
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
  };
  const closed: Job = {
    ...job,
    id: "demo-job-closed",
    number: 1000,
    description: "PM inspection.",
    workNotes: "Completed the planned maintenance and returned the truck to service.",
    orderType: "pm",
    pmPlan: "lpg",
    status: "completed",
    createdAt: daysAgo(12),
    startedAt: daysAgo(12),
    completedAt: daysAgo(12),
    labor: [{ id: "demo-labor-2", description: "LPG planned maintenance.", hours: 1.5, rate: 135, addedBy: "DM" }],
    parts: [],
    signature: "demo",
    signerName: "Alex Rivera",
    signedAt: daysAgo(12),
  };
  const partsOrder: PartsOrder = {
    id: "demo-parts-1",
    number: 500,
    companyName: "North Yard Supply",
    phone: "401-555-0190",
    email: "sales@northyard.example",
    street: "44 Mill Street",
    state: "RI",
    zip: "02886",
    contactName: "Sam Cole",
    contactPhone: "401-555-0191",
    truckMake: "",
    truckModel: "",
    truckSerial: "",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    lines: [{ id: "demo-pline-1", partNumber: "FIL-88", description: "Hydraulic filter", qty: 2, price: 26, cost: 18, markup: 30 }],
    paymentType: "cc",
    paymentDetail: "cod",
    status: "ordered",
    createdAt: daysAgo(3),
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
    log: [{ id: "demo-log-1", person: "Demo", initials: "DM", action: "Created", at: daysAgo(3) }],
  };
  const purchaseOrder: PurchaseOrder = {
    id: "demo-po-1",
    number: 1050,
    creatorInitials: "DM",
    description: "Replacement carriage hose",
    price: 48,
    cost: 32,
    markup: 30,
    status: "open",
    jobId: job.id,
    createdAt: daysAgo(1),
    log: [{ id: "demo-log-2", person: "Demo", initials: "DM", action: "Created", at: daysAgo(1) }],
  };
  return {
    settings: {
      shopName: "Demo Shop",
      shopPhone: "401-555-0100",
      shopEmail: "desk@demoshop.example",
      laborRate: 135,
      taxPercent: 7,
      nextNumber: 1002,
      nextPo: 1051,
      docPrefix: "DM",
    },
    jobs: [job, closed],
    purchaseOrders: [purchaseOrder],
    companies: [company],
    partsOrders: [partsOrder],
    decisions: [],
    members: [{ userId: "demo", name: "Demo", email: "demo@example.com", role: "owner", shortCode: "DM" }],
    inviteCode: "DEMO01",
  };
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function isDemo(): boolean {
  return storage()?.getItem(FLAG) === "1";
}

export function readDemo(): DemoBoard {
  const raw = storage()?.getItem(DATA);
  if (!raw) return demoSeed();
  try {
    const parsed = JSON.parse(raw) as DemoBoard;
    if (!parsed?.settings || !Array.isArray(parsed.jobs)) return demoSeed();
    return parsed;
  } catch {
    return demoSeed();
  }
}

export function writeDemo(board: DemoBoard): void {
  storage()?.setItem(DATA, JSON.stringify(board));
}

export function enterDemo(): void {
  const box = storage();
  if (!box) return;
  box.setItem(FLAG, "1");
  if (!box.getItem(DATA)) box.setItem(DATA, JSON.stringify(demoSeed()));
  if (window.location.pathname === "/") window.location.reload();
  else window.location.assign("/");
}

export function leaveDemo(): void {
  storage()?.removeItem(FLAG);
  if (window.location.pathname === "/") window.location.reload();
  else window.location.assign("/");
}
