import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { round2, totals, laborAmount, partAmount, companyCost } from "./money.ts";
import { lineCode } from "./prefix.ts";
import type { Job, PartsOrder, PartsStatus, PaymentDetail, PurchaseOrder } from "@/lib/shop/types";
import { PARTS_STATUS_LABEL, PAYMENT_DETAIL_LABEL } from "./types.ts";

export type Frame = "days" | "weeks" | "months";

export type MoneyBucket = { label: string; labor: number; parts: number; partsOnly: number };

export type ZeroBill = {
  kind: "job" | "parts";
  id: string;
  title: string;
  who: string;
  lines: number;
};

export type StatusSlice = { status: PartsStatus; label: string; count: number; amount: number };

export type PersonBooks = {
  code: string;
  name: string;
  hours: number;
  labor: number;
  parts: number;
  lines: number;
  purchaseOrders: number;
  purchaseTotal: number;
};

export type Books = {
  rangeLabel: string;
  workOrders: number;
  finished: number;
  open: number;
  workTotal: number;
  labor: number;
  parts: number;
  tax: number;
  buckets: MoneyBucket[];
  zeroOrders: number;
  zeroLines: number;
  zeroBills: ZeroBill[];
  partsOnlyTotal: number;
  partsOnlyCost: number;
  partsOnlyCount: number;
  partsStatus: StatusSlice[];
  terms: { detail: PaymentDetail; label: string; count: number; amount: number }[];
  poBilled: number;
  poCost: number;
  poCount: number;
  people: PersonBooks[];
};

const STATUSES: PartsStatus[] = ["not_ordered", "ordered", "in_store", "picked_up"];
const TERMS: PaymentDetail[] = ["cod", "prepaid", "net30"];

function partsTotal(order: PartsOrder): number {
  return round2(order.lines.reduce((sum, line) => sum + round2(line.qty * line.price), 0));
}

function partsCost(order: PartsOrder): number {
  return round2(order.lines.reduce((sum, line) => sum + round2(line.qty * companyCost(line.cost, line.price, line.markup)), 0));
}

export function unpricedPartCount(lines: { price: number; description?: string; partNumber?: string; noCharge?: boolean }[]): number {
  return lines.filter((line) => !line.noCharge && line.price <= 0 && ((line.description ?? "").trim() || (line.partNumber ?? "").trim())).length;
}

export function companyBooks(
  jobs: Job[],
  orders: PartsOrder[],
  frame: Frame,
  now = new Date(),
  purchaseOrders: PurchaseOrder[] = [],
  members: { shortCode: string; name: string }[] = [],
): Books {
  const { start, end, count, label, rangeLabel } = frameRange(frame, now);
  const buckets: MoneyBucket[] = Array.from({ length: count }, (_, index) => ({
    label: label(index),
    labor: 0,
    parts: 0,
    partsOnly: 0,
  }));
  const inside = (iso: string) => {
    const time = parseISO(iso).getTime();
    return time >= start.getTime() && time <= end.getTime();
  };
  const add = (iso: string, field: keyof Omit<MoneyBucket, "label">, amount: number) => {
    const index = bucketIndex(frame, start, iso);
    if (index < 0 || index >= count || amount <= 0) return;
    buckets[index][field] = round2(buckets[index][field] + amount);
  };

  let workOrders = 0;
  let finished = 0;
  let open = 0;
  let workTotal = 0;
  let labor = 0;
  let parts = 0;
  let tax = 0;
  let zeroOrders = 0;
  let zeroLineCount = 0;
  const zeroBills: ZeroBill[] = [];

  for (const job of jobs) {
    if (job.status === "void") continue;
    if (!inside(job.createdAt)) continue;
    const money = totals(job);
    workOrders += 1;
    if (job.status === "completed") finished += 1;
    else open += 1;
    workTotal = round2(workTotal + money.total);
    labor = round2(labor + money.labor + money.pm);
    parts = round2(parts + money.parts);
    tax = round2(tax + money.tax);
    add(job.createdAt, "labor", round2(money.labor + money.pm));
    add(job.createdAt, "parts", money.parts);
    const zeros = unpricedPartCount(job.parts);
    if (zeros > 0) {
      zeroOrders += 1;
      zeroLineCount += zeros;
      zeroBills.push({
        kind: "job",
        id: job.id,
        title: `INV-${job.number}`,
        who: (job.company || job.customerName).trim() || "No company",
        lines: zeros,
      });
    }
  }

  const statusMap = new Map<PartsStatus, StatusSlice>(
    STATUSES.map((status) => [status, { status, label: PARTS_STATUS_LABEL[status], count: 0, amount: 0 }]),
  );
  const termMap = new Map<PaymentDetail, { detail: PaymentDetail; label: string; count: number; amount: number }>(
    TERMS.map((detail) => [detail, { detail, label: PAYMENT_DETAIL_LABEL[detail], count: 0, amount: 0 }]),
  );
  let partsOnlyTotal = 0;
  let partsOnlyCost = 0;
  let partsOnlyCount = 0;

  for (const order of orders) {
    if (!inside(order.createdAt)) continue;
    const amount = partsTotal(order);
    partsOnlyCount += 1;
    partsOnlyTotal = round2(partsOnlyTotal + amount);
    partsOnlyCost = round2(partsOnlyCost + partsCost(order));
    add(order.createdAt, "partsOnly", amount);
    const slice = statusMap.get(order.status);
    if (slice) {
      slice.count += 1;
      slice.amount = round2(slice.amount + amount);
    }
    const term = termMap.get(order.paymentDetail);
    if (term) {
      term.count += 1;
      term.amount = round2(term.amount + amount);
    }
    const zeros = unpricedPartCount(order.lines);
    if (zeros > 0) {
      zeroOrders += 1;
      zeroLineCount += zeros;
      zeroBills.push({
        kind: "parts",
        id: order.id,
        title: `PTS${order.number}`,
        who: order.companyName.trim() || order.contactName.trim() || "No company",
        lines: zeros,
      });
    }
  }

  let poBilled = 0;
  let poCost = 0;
  let poCount = 0;
  for (const order of purchaseOrders) {
    if (!inside(order.createdAt)) continue;
    poCount += 1;
    poBilled = round2(poBilled + order.price);
    poCost = round2(poCost + companyCost(order.cost, order.price, order.markup));
  }

  return {
    rangeLabel,
    workOrders,
    finished,
    open,
    workTotal,
    labor,
    parts,
    tax,
    buckets,
    zeroOrders,
    zeroLines: zeroLineCount,
    zeroBills,
    partsOnlyTotal,
    partsOnlyCost,
    partsOnlyCount,
    partsStatus: STATUSES.map((status) => statusMap.get(status)!),
    terms: TERMS.map((detail) => termMap.get(detail)!),
    poBilled,
    poCost,
    poCount,
    people: peopleBooks(jobs, purchaseOrders, members, inside),
  };
}

function peopleBooks(
  jobs: Job[],
  purchaseOrders: PurchaseOrder[],
  members: { shortCode: string; name: string }[],
  inside: (iso: string) => boolean,
): PersonBooks[] {
  const rows = new Map<string, PersonBooks>();
  const ensure = (code: string) => {
    const existing = rows.get(code);
    if (existing) return existing;
    const created: PersonBooks = {
      code,
      name: "",
      hours: 0,
      labor: 0,
      parts: 0,
      lines: 0,
      purchaseOrders: 0,
      purchaseTotal: 0,
    };
    rows.set(code, created);
    return created;
  };

  for (const job of jobs) {
    if (job.status === "void" || !inside(job.createdAt)) continue;
    for (const line of job.labor) {
      if (!line.description.trim()) continue;
      const row = ensure(lineCode(line.addedBy) || "unknown");
      row.hours = round2(row.hours + line.hours);
      row.labor = round2(row.labor + laborAmount(line));
      row.lines += 1;
    }
    for (const line of job.parts) {
      if (!line.partNumber.trim() && !line.description.trim()) continue;
      const row = ensure(lineCode(line.addedBy) || "unknown");
      row.parts = round2(row.parts + partAmount(line));
      row.lines += 1;
    }
  }

  for (const order of purchaseOrders) {
    if (!inside(order.createdAt)) continue;
    const row = ensure(lineCode(order.creatorInitials) || "shop");
    row.purchaseOrders += 1;
    row.purchaseTotal = round2(row.purchaseTotal + companyCost(order.cost, order.price, order.markup));
  }

  const names = new Map(members.map((member) => [lineCode(member.shortCode), member.name.trim()]));
  const people = [...rows.values()].filter((row) => row.lines > 0 || row.purchaseOrders > 0);
  for (const row of people) {
    if (row.code === "shop") row.name = "Shop";
    else if (row.code === "unknown") row.name = "Not recorded";
    else row.name = names.get(row.code) || row.code;
  }
  const rank = (row: PersonBooks) => (row.code === "unknown" ? 2 : row.code === "shop" ? 1 : 0);
  people.sort(
    (a, b) => rank(a) - rank(b) || b.labor + b.parts - (a.labor + a.parts) || a.name.localeCompare(b.name),
  );
  return people;
}

function frameRange(frame: Frame, now: Date) {
  if (frame === "days") {
    const start = startOfDay(subDays(now, 6));
    return {
      start,
      end: now,
      count: 7,
      rangeLabel: "Last 7 days",
      label: (index: number) => format(addDays(start, index), "EEE"),
    };
  }
  if (frame === "weeks") {
    const start = startOfWeek(subWeeks(now, 7));
    return {
      start,
      end: now,
      count: 8,
      rangeLabel: "Last 8 weeks",
      label: (index: number) => format(addWeeks(start, index), "M/d"),
    };
  }
  const start = startOfMonth(subMonths(now, 5));
  return {
    start,
    end: now,
    count: 6,
    rangeLabel: "Last 6 months",
    label: (index: number) => format(addMonths(start, index), "MMM"),
  };
}

function bucketIndex(frame: Frame, start: Date, iso: string): number {
  const date = parseISO(iso);
  if (frame === "days") return differenceInCalendarDays(date, start);
  if (frame === "weeks") return differenceInCalendarWeeks(date, start);
  return differenceInCalendarMonths(date, start);
}
