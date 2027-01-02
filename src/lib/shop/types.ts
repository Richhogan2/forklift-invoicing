export type OrderType = "repair" | "pm";

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  repair: "Repair",
  pm: "PM",
};

export function orderTypeOf(value: unknown): OrderType {
  return value === "pm" ? "pm" : "repair";
}

export type PmPlan = "lpg" | "electric" | "pallet";

export const PM_PLANS: { id: PmPlan; label: string; price: number }[] = [
  { id: "lpg", label: "LPG/Diesel", price: 200 },
  { id: "electric", label: "Electric", price: 125 },
  { id: "pallet", label: "Pallet Jack", price: 75 },
];

export function pmPlanOf(value: unknown): PmPlan | null {
  return value === "lpg" || value === "electric" || value === "pallet" ? value : null;
}

export function pmPrice(plan: PmPlan | null): number {
  return PM_PLANS.find((item) => item.id === plan)?.price ?? 0;
}

export type PmCheckStatus = "ok" | "adjusted" | "not_ok";

export const PM_CHECK_OPTIONS: { id: PmCheckStatus; label: string }[] = [
  { id: "ok", label: "Ok" },
  { id: "adjusted", label: "Adjusted" },
  { id: "not_ok", label: "Not ok" },
];

export type PmCheck = {
  status: PmCheckStatus | null;
  note: string;
};

export type PmChecks = Partial<Record<PmPlan, Record<string, PmCheck>>>;

export const PM_LISTS: Record<PmPlan, readonly string[]> = {
  lpg: [
    "Engine oil and filter",
    "Fuel filter",
    "Air filter",
    "Belts",
    "Exhaust",
    "Coolant",
    "Hydraulic filter",
    "Hydraulic oil",
    "Hydraulic hoses",
    "Lift cylinders",
    "Tilt cylinders",
    "Transmission oil",
    "Differential oil",
    "Mast chains",
    "Mast rollers",
    "Carriage rollers",
    "Forks",
    "Fork pins",
    "Parking brake",
    "Steer axle",
    "Tie rods",
    "Grease points",
    "Alternator",
    "Brake fluid",
  ],
  electric: [
    "Hydraulic filter",
    "Hydraulic oil",
    "Hydraulic hoses",
    "Lift cylinders",
    "Tilt cylinders",
    "Mast chains",
    "Mast rollers",
    "Carriage rollers",
    "Forks",
    "Fork pins",
    "Service brake",
    "Parking brake",
    "Steer axle",
    "Tie rods",
    "Grease points",
    "Battery",
    "Battery cables",
    "Battery connector",
    "Contactors",
    "Overhead guard",
    "Data plate",
    "Drive motor",
    "Motor brushes",
    "Mast channels",
    "Brake lines",
    "Brake fluid",
    "Brake shoes",
    "Brake drums",
    "Chain anchors",
  ],
  pallet: [
    "Forks",
    "Load wheels",
    "Drive wheel",
    "Hydraulic oil",
    "Lift cylinder",
    "Battery",
    "Battery connector",
    "Cables",
    "Horn",
    "Brake",
    "Belly switch",
    "Contactor",
    "Hydraulic hoses",
  ],
};

export function pmChecksOf(value: unknown): PmChecks {
  const source = typeof value === "string" ? readJson(value) : value;
  if (!source || typeof source !== "object") return {};
  const checks: PmChecks = {};
  for (const plan of ["lpg", "electric", "pallet"] as const) {
    const rows = (source as Record<string, unknown>)[plan];
    if (!rows || typeof rows !== "object") continue;
    const kept: Record<string, PmCheck> = {};
    for (const item of PM_LISTS[plan]) {
      const row = (rows as Record<string, unknown>)[item];
      if (!row || typeof row !== "object") continue;
      const status = (row as { status?: unknown }).status;
      const note = String((row as { note?: unknown }).note ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 160);
      const picked: PmCheckStatus | null = status === "ok" || status === "adjusted" || status === "not_ok" ? status : null;
      if (!picked && !note) continue;
      kept[item] = { status: picked, note };
    }
    if (Object.keys(kept).length > 0) checks[plan] = kept;
  }
  return checks;
}

function readJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export type JobStatus = "new" | "pending" | "completed" | "void";

export function jobStatusOf(value: unknown): JobStatus {
  return value === "pending" || value === "completed" || value === "void" ? value : "new";
}

export const STATUS_LABEL: Record<JobStatus, string> = {
  new: "New Job",
  pending: "Pending",
  completed: "Completed",
  void: "Void",
};

export type LaborStatus = "return" | "parts" | "approval" | "completed";

export type LaborLine = {
  warranty?: boolean;
  afterHours?: boolean;
  status?: LaborStatus;
  id: string;
  description: string;
  hours: number;
  rate: number;
  addedBy: string;
  addedAt?: string;
};

export type PartLine = {
  id: string;
  partNumber: string;
  description: string;
  qty: number;
  price: number;
  addedBy: string;
  noCharge?: boolean;
  taxable?: boolean;
};

export type Job = {
  id: string;
  number: number;
  creatorInitials: string;
  customerName: string;
  company: string;
  phone: string;
  email: string;
  street: string;
  city?: string;
  state: string;
  zip: string;
  contactPhone: string;
  truckMake: string;
  truckModel: string;
  truckSerial: string;
  truckSubId: string;
  truckMast: string;
  truckEngineMake: string;
  truckEngineSize: string;
  orderType: OrderType;
  pmPlan: PmPlan | null;
  pmAmount?: number;
  pmChecks: PmChecks;
  description: string;
  workNotes: string;
  status: JobStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  labor: LaborLine[];
  parts: PartLine[];
  taxPercent: number;
  signature: string | null;
  signerName: string;
  signedAt: string | null;
  qbSentAt: string | null;
  qbSentHash: string | null;
  paidAt: string | null;
  assignedUserId: string;
  assignedName: string;
  linkedBy?: string;
};

export type ShopSettings = {
  afterHoursRate: number;
  shopName: string;
  shopPhone: string;
  shopEmail: string;
  laborRate: number;
  taxPercent: number;
  nextNumber: number;
  nextPo: number;
  docPrefix: string;
};

export type NewJobInput = {
  customerName: string;
  company: string;
  phone: string;
  email: string;
  street: string;
  city?: string;
  state: string;
  zip: string;
  contactPhone: string;
  truckMake: string;
  truckModel: string;
  truckSerial: string;
  truckSubId: string;
  truckMast: string;
  truckEngineMake: string;
  truckEngineSize: string;
  orderType: OrderType;
  pmPlan: PmPlan | null;
  description: string;
  status: "new" | "pending";
  assignedUserId: string;
};

export type Company = {
  id: string;
  name: string;
  phone: string;
  email: string;
  street: string;
  city?: string;
  state: string;
  zip: string;
  contactName: string;
  contactPhone: string;
  createdAt: string;
};

export type NewCompanyInput = Omit<Company, "id" | "createdAt">;

export type HomeTab =
  | "create-wo"
  | "non-billable"
  | "create-po"
  | "create-company"
  | "create-parts"
  | "find-wo"
  | "find-po"
  | "find-parts"
  | "find-company"
  | "find-truck"
  | "service-area"
  | "customer-map"
  | "send-qb"
  | "financials"
  | "dashboard"
  | "decisions"
  | "planned-maintenance";

export const HOME_TABS: { id: HomeTab; label: string }[] = [
  { id: "create-company", label: "Create Company" },
  { id: "find-company", label: "Find Company" },
  { id: "find-truck", label: "Find Truck" },
  { id: "service-area", label: "Service area" },
  { id: "customer-map", label: "Customer map" },
  { id: "create-wo", label: "Create Work Order" },
  { id: "non-billable", label: "Non-billable hours" },
  { id: "find-wo", label: "Find Work Orders" },
  { id: "create-po", label: "Create PO" },
  { id: "find-po", label: "Find PO" },
  { id: "create-parts", label: "Create Parts Order" },
  { id: "find-parts", label: "Find Parts Order" },
  { id: "send-qb", label: "Send to QB" },
  { id: "financials", label: "Financials" },
  { id: "dashboard", label: "Dashboard" },
  { id: "decisions", label: "Decisions" },
  { id: "planned-maintenance", label: "Planned Maintenance" },
];

export const HOME_SECTIONS: { label: string; tabs: HomeTab[] }[] = [
  { label: "Dashboard", tabs: ["dashboard"] },
  { label: "Company and truck", tabs: ["create-company", "find-company", "find-truck", "service-area", "customer-map"] },
  { label: "Work orders", tabs: ["create-wo", "non-billable", "find-wo", "create-po", "find-po"] },
  { label: "Parts", tabs: ["create-parts", "find-parts"] },
  { label: "QuickBooks", tabs: ["send-qb"] },
  { label: "Books", tabs: ["financials", "decisions"] },
  { label: "Maintenance", tabs: ["planned-maintenance"] },
];

export function homeTab(value: unknown): HomeTab {
  return openedTab(value) ?? "create-wo";
}

export function openedTab(value: unknown): HomeTab | null {
  return HOME_TABS.some((tab) => tab.id === value) ? (value as HomeTab) : null;
}

function emptySearch(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value !== "string") return true;
  const text = value.trim().toLowerCase();
  return text === "" || text === "null" || text === "undefined";
}

export function homeSearch(search: Record<string, unknown>): { tab: HomeTab | null; order: string | null; list: "new" | "pending" | null } {
  const order = typeof search.order === "string" ? search.order.trim() : "";
  return {
    tab: search.desk === "tech" && emptySearch(search.tab) ? "find-wo" : openedTab(search.tab),
    order: !order || order.toLowerCase() === "null" || order.toLowerCase() === "undefined" ? null : order,
    list: search.list === "new" || search.list === "pending" ? search.list : null,
  };
}

export type ShopDecision = {
  id: string;
  userId: string;
  person: string;
  docKind: "job" | "po";
  docId: string;
  docLabel: string;
  place: string;
  summary: string;
  phoneText: string;
  shopText: string;
  status: "open" | "phone" | "shop" | "done";
  allowPhone: boolean;
  opId: string;
};

export type DecisionReport = {
  opId: string;
  docKind: "job" | "po";
  docId: string;
  docLabel: string;
  place: string;
  summary: string;
  phoneText: string;
  shopText: string;
  allowPhone: boolean;
  payload: string;
};

export type PaymentType = "cash" | "cc" | "check";
export type PaymentDetail = "cod" | "prepaid" | "net30";

export const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  cash: "Cash",
  cc: "CC",
  check: "Check",
};

export const PAYMENT_DETAIL_LABEL: Record<PaymentDetail, string> = {
  cod: "COD",
  prepaid: "Pre-paid",
  net30: "Net-30",
};

export function paymentTypeOf(value: unknown): PaymentType {
  return value === "cc" || value === "check" ? value : "cash";
}

export function paymentDetailOf(value: unknown): PaymentDetail {
  return value === "prepaid" || value === "net30" ? value : "cod";
}

export type PartsStatus = "ordered" | "not_ordered" | "in_store" | "picked_up";

export const PARTS_STATUS_LABEL: Record<PartsStatus, string> = {
  ordered: "Ordered",
  not_ordered: "Not ordered",
  in_store: "In-store",
  picked_up: "Picked up",
};

export function partsStatusOf(value: unknown): PartsStatus {
  if (value === "ordered" || value === "in_store" || value === "picked_up") return value;
  return "not_ordered";
}

export type DocLog = {
  id: string;
  person: string;
  initials: string;
  action: "Created" | "Updated";
  at: string;
};

export type PartsOrderLine = {
  id: string;
  partNumber: string;
  description: string;
  qty: number;
  price: number;
  cost: number;
  markup: number;
  supplier: string;
};

export type PartsOrder = {
  id: string;
  number: number;
  companyName: string;
  phone: string;
  email: string;
  street: string;
  city?: string;
  state: string;
  zip: string;
  contactName: string;
  contactPhone: string;
  truckMake: string;
  truckModel: string;
  truckSerial: string;
  truckSubId: string;
  truckMast: string;
  truckEngineMake: string;
  truckEngineSize: string;
  lines: PartsOrderLine[];
  paymentType: PaymentType;
  paymentDetail: PaymentDetail;
  status: PartsStatus;
  createdAt: string;
  qbSentAt: string | null;
  qbSentHash: string | null;
  paidAt: string | null;
  creatorInitials?: string;
  log?: DocLog[];
};

export type NewPartsOrderInput = Omit<PartsOrder, "id" | "number" | "createdAt" | "qbSentAt" | "qbSentHash" | "paidAt">;

export type PoStatus = "open" | "closed";

export type PurchaseOrder = {
  id: string;
  number: number;
  creatorInitials: string;
  description: string;
  price: number;
  cost: number;
  markup: number;
  status: PoStatus;
  jobId: string | null;
  createdAt: string;
  log?: DocLog[];
};

export type NewPoInput = {
  description: string;
  price: number;
  cost: number;
  markup: number;
  jobId: string | null;
};



export interface NonBillable {
  id: string;
  userId: string;
  day: string;
  hours: number;
  description: string;
  createdAt?: string;
}
