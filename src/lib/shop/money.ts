import { activePrefix } from "./prefix.ts";
import type { Job, LaborLine, PartLine } from "@/lib/shop/types";
import { pmPrice, type PmPlan } from "./types.ts";
import { format, isToday, isYesterday, parseISO } from "date-fns";

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function money(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(round2(n));
}

export function laborAmount(line: Pick<LaborLine, "hours" | "rate" | "warranty">): number {
  if (line.warranty) return 0;
  return round2(line.hours * line.rate);
}

export function partAmount(line: Pick<PartLine, "qty" | "price"> & { noCharge?: boolean }): number {
  if (line.noCharge) return 0;
  return round2(line.qty * line.price);
}

export function partTax(line: Pick<PartLine, "qty" | "price"> & { noCharge?: boolean; taxable?: boolean }, rate: number): number {
  if (line.taxable === false) return 0;
  const percent = Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : 0;
  return round2(partAmount(line) * (percent / 100));
}

export function partWithTax(line: Pick<PartLine, "qty" | "price"> & { noCharge?: boolean; taxable?: boolean }, rate: number): number {
  return round2(partAmount(line) + partTax(line, rate));
}

export const MARKUP_PRESETS = [10, 15, 20, 30] as const;

export function billedFromCost(cost: number, markupPercent: number): number {
  return round2(Math.max(0, cost) * (1 + Math.max(0, markupPercent) / 100));
}

export function companyCost(cost: number, price: number, markup: number): number {
  if (cost > 0 || markup > 0) return round2(cost);
  return round2(price);
}

export function jobPmAmount(job: { orderType?: string; pmPlan?: PmPlan | null; pmAmount?: number }): number {
  if (job.orderType !== "pm") return 0;
  if (typeof job.pmAmount === "number" && job.pmAmount > 0) return round2(job.pmAmount);
  return pmPrice(job.pmPlan ?? null);
}

export function totals(job: Pick<Job, "labor" | "parts" | "taxPercent" | "orderType" | "pmPlan" | "pmAmount">) {
  const labor = round2(job.labor.reduce((sum, line) => sum + laborAmount(line), 0));
  const pm = jobPmAmount(job);
  const parts = round2(job.parts.reduce((sum, line) => sum + partAmount(line), 0));
  const tax = round2(job.parts.reduce((sum, line) => sum + partTax(line, job.taxPercent), 0));
  const subtotal = round2(labor + pm + parts);
  const total = round2(subtotal + tax);
  return { labor, pm, parts, subtotal, tax, total };
}

export function invoiceLabel(number: number, initials = ""): string {
  const who = initials.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  if (who) return `${who}-${number}`;
  const prefix = activePrefix();
  return prefix ? `${prefix}-${number}` : `INV-${number}`;
}

export function poLabel(number: number, initials = ""): string {
  const who = initials.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  if (who) return `${who}-${number}`;
  const prefix = activePrefix();
  return prefix ? `${prefix}${number}` : `PO-${number}`;
}

export function partsLabel(number: number): string {
  const prefix = activePrefix();
  return prefix ? `${prefix}-P${number}` : `PTS-${number}`;
}

export function timeLabel(iso: string): string {
  return format(parseISO(iso), "MMM d · h:mm a");
}

export function dayKey(iso: string): string {
  return format(parseISO(iso), "yyyy-MM-dd");
}

export function dayLabel(iso: string): string {
  const date = parseISO(iso);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE, MMM d");
}

export function qbDate(iso: string): string {
  return format(parseISO(iso), "MM/dd/yyyy");
}

export function customerDisplayName(job: Pick<Job, "company" | "customerName">): string {
  const company = job.company.trim();
  const name = job.customerName.trim();
  return (company || name || "Customer").replace(/\s+/g, " ");
}
