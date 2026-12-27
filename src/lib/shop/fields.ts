export const MAX_MONEY = 1_000_000;
export const MAX_QTY = 10_000;
export const MAX_HOURS = 1_000;
export const MAX_RATE = 10_000;
export const MAX_NOTE = 4_000;

export function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

export function clampNumber(value: unknown, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round((n + Number.EPSILON) * 100) / 100);
}

export function decimalText(value: string, max = MAX_MONEY): string {
  const cleaned = value.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  const fraction = rest.join("").slice(0, 2);
  const next = rest.length > 0 ? `${whole || "0"}.${fraction}` : whole;
  if (next === "" || next === ".") return next;
  const amount = Number(next);
  if (!Number.isFinite(amount) || amount > max) return String(max);
  return next;
}

export function fieldText(value: string, inputMode?: string): string {
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "");
  if (inputMode === "tel") return cleaned.replace(/[^\d+\-().\s]/g, "").slice(0, 20);
  if (inputMode === "numeric") return cleaned.replace(/[^\d-]/g, "").slice(0, 12);
  if (inputMode === "email") return cleaned.replace(/\s/g, "").slice(0, 160);
  return cleaned;
}
