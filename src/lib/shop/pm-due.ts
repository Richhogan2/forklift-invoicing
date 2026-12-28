import type { Job, PmPlan } from "./types.ts";
import { PM_PLANS } from "./types.ts";
import { totals } from "./money.ts";

export type PmBand = "overdue" | "due" | "open" | "recent";

export type PmDueRow = {
  key: string;
  company: string;
  phone: string;
  truck: string;
  jobId: string;
  number: number;
  creatorInitials: string;
  open: boolean;
  days: number;
  band: PmBand;
  plan: PmPlan | null;
  pmCount: number;
};

const DAY = 86_400_000;
const DUE_DAYS = 122;
const OVERDUE_DAYS = 183;

function dollars(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function invoiceTotal(job: Job): number {
  return totals(job).total;
}

function truckLabel(job: Job): string {
  return [job.truckMake, job.truckModel, job.truckSerial].map((part) => part.trim()).filter(Boolean).join(" ");
}

function truckKey(job: Job): string {
  const company = (job.company.trim() || job.customerName.trim()).toLowerCase();
  const truck = [job.truckMake, job.truckModel, job.truckSerial].map((part) => part.trim().toLowerCase()).join("|");
  return truck.replace(/\|/g, "") ? `${company}|${truck}` : company;
}

function when(job: Job): number {
  const raw = job.status === "completed" ? job.completedAt || job.signedAt || job.createdAt : job.startedAt || job.createdAt;
  const time = new Date(raw).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function bandFor(open: boolean, days: number): PmBand {
  if (open) return "open";
  if (days >= OVERDUE_DAYS) return "overdue";
  if (days >= DUE_DAYS) return "due";
  return "recent";
}

export function pmDueList(jobs: Job[], now = Date.now()): PmDueRow[] {
  const groups = new Map<string, Job[]>();
  for (const job of jobs) {
    if (job.orderType !== "pm") continue;
    const key = truckKey(job);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(job);
    groups.set(key, list);
  }
  const rows: PmDueRow[] = [];
  for (const [key, list] of groups) {
    const latest = [...list].sort((a, b) => when(b) - when(a))[0];
    if (!latest) continue;
    const open = latest.status === "new" || latest.status === "pending";
    const days = Math.max(0, Math.floor((now - when(latest)) / DAY));
    rows.push({
      key,
      company: latest.company.trim() || latest.customerName.trim() || "Customer",
      phone: latest.phone.trim(),
      truck: truckLabel(latest),
      jobId: latest.id,
      number: latest.number,
      creatorInitials: latest.creatorInitials,
      open,
      days,
      band: bandFor(open, days),
      plan: latest.pmPlan,
      pmCount: list.length,
    });
  }
  const rank: Record<PmBand, number> = { overdue: 0, due: 1, open: 2, recent: 3 };
  return rows.sort((a, b) => rank[a.band] - rank[b.band] || b.days - a.days || a.company.localeCompare(b.company));
}

export type PmDueSummary = {
  total: number;
  open: number;
  closed: number;
  recent: number;
  due: number;
  overdue: number;
  types: { id: PmPlan | "unset"; label: string; count: number }[];
};

export function pmDueSummary(rows: PmDueRow[]): PmDueSummary {
  const count = (band: PmBand) => rows.filter((row) => row.band === band).length;
  const types = [
    ...PM_PLANS.map((plan) => ({
      id: plan.id,
      label: plan.label,
      count: rows.filter((row) => row.plan === plan.id).length,
    })),
    { id: "unset" as const, label: "Not chosen", count: rows.filter((row) => !row.plan).length },
  ];
  return {
    total: rows.length,
    open: count("open"),
    closed: rows.length - count("open"),
    recent: count("recent"),
    due: count("due"),
    overdue: count("overdue"),
    types: types.filter((item) => item.count > 0 || item.id !== "unset"),
  };
}

export type PmBooks = {
  trucks: number;
  openInvoices: number;
  closedInvoices: number;
  openMoney: number;
  closedMoney: number;
  types: { id: PmPlan | "unset"; label: string; trucks: number; money: number }[];
  frames: { id: "recent" | "due" | "overdue"; label: string; trucks: number; money: number }[];
};

export function pmBooks(jobs: Job[], now = Date.now()): PmBooks {
  const rows = pmDueList(jobs, now);
  const summary = pmDueSummary(rows);
  const amounts = new Map(jobs.map((job) => [job.id, invoiceTotal(job)]));
  let openInvoices = 0;
  let closedInvoices = 0;
  let openMoney = 0;
  let closedMoney = 0;
  const typeMoney = new Map<PmPlan | "unset", number>();
  for (const job of jobs) {
    if (job.orderType !== "pm") continue;
    const amount = amounts.get(job.id) ?? 0;
    if (job.status === "completed") {
      closedInvoices += 1;
      closedMoney = dollars(closedMoney + amount);
    } else {
      openInvoices += 1;
      openMoney = dollars(openMoney + amount);
    }
    const key = job.pmPlan ?? "unset";
    typeMoney.set(key, dollars((typeMoney.get(key) ?? 0) + amount));
  }
  const frameMoney = (band: PmBand) =>
    dollars(rows.filter((row) => row.band === band).reduce((sum, row) => sum + (amounts.get(row.jobId) ?? 0), 0));
  const types = [
    ...PM_PLANS.map((plan) => ({
      id: plan.id,
      label: plan.label,
      trucks: rows.filter((row) => row.plan === plan.id).length,
      money: typeMoney.get(plan.id) ?? 0,
    })),
    {
      id: "unset" as const,
      label: "Not chosen",
      trucks: rows.filter((row) => !row.plan).length,
      money: typeMoney.get("unset") ?? 0,
    },
  ];
  return {
    trucks: summary.total,
    openInvoices,
    closedInvoices,
    openMoney,
    closedMoney,
    types: types.filter((item) => item.trucks > 0 || item.money > 0 || item.id !== "unset"),
    frames: [
      { id: "recent", label: "Under 4 months", trucks: summary.recent, money: frameMoney("recent") },
      { id: "due", label: "4–6 months", trucks: summary.due, money: frameMoney("due") },
      { id: "overdue", label: "6+ months", trucks: summary.overdue, money: frameMoney("overdue") },
    ],
  };
}
