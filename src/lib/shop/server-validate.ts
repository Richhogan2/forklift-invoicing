import { MAX_HOURS, MAX_MONEY, MAX_QTY, MAX_RATE, clampNumber, cleanText } from "./fields.ts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ZIP = /^\d{5}(-\d{4})?$/;

export function recordId(value: unknown, label: string): string {
  const id = cleanText(value, 80);
  if (!UUID.test(id)) throw new Error(`${label} is missing.`);
  return id;
}

export function phoneField(value: unknown, label: string, required: boolean, complete = false): string {
  const phone = cleanText(value, 40).replace(/[^\d+\-().\s]/g, "").slice(0, 20);
  const digits = phone.replace(/\D/g, "");
  if (!digits) {
    if (required) throw new Error(`Enter the ${label}.`);
    return "";
  }
  if ((required || complete) && (digits.length < 7 || digits.length > 15)) {
    throw new Error(`Enter a valid ${label}.`);
  }
  if (digits.length > 15) throw new Error(`Enter a valid ${label}.`);
  return phone;
}

export function emailField(value: unknown, required: boolean): string {
  const email = cleanText(value, 160).replace(/\s/g, "");
  if (!email) {
    if (required) throw new Error("Enter the company email.");
    return "";
  }
  const domain = email.split("@")[1] ?? "";
  const finished = email.includes("@") && domain.includes(".");
  if ((required || finished) && !EMAIL.test(email)) throw new Error("Enter a valid email, or leave it blank.");
  return email;
}

export function zipField(value: unknown, strict: boolean): string {
  const zip = cleanText(value, 12).replace(/[^\d-]/g, "").slice(0, 10);
  if (!zip) return "";
  if (ZIP.test(zip)) return zip;
  if (!strict && /^\d{1,4}$/.test(zip)) return zip;
  throw new Error("Enter a 5-digit zip code.");
}

export function stateField(value: unknown): string {
  const state = cleanText(value, 40);
  if (!state) return "";
  if (!/^[A-Za-z][A-Za-z .'-]*$/.test(state)) throw new Error("Enter a state name.");
  return state;
}

export function moneyField(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) throw new Error("Enter a valid price.");
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function markupField(value: unknown): number {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1000) throw new Error("Enter a valid markup.");
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function qtyField(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_QTY) throw new Error("Enter a valid quantity.");
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function hoursField(value: unknown): number {
  return clampNumber(value, MAX_HOURS);
}

export function rateField(value: unknown): number {
  const rate = clampNumber(value, MAX_RATE);
  return rate || 135;
}

export function taxField(value: unknown): number {
  return Math.min(100, clampNumber(value, 100));
}

export function signatureField(value: unknown): string {
  const signature = String(value ?? "").trim();
  if (!signature.startsWith("data:image/png;base64,") && !signature.startsWith("data:image/jpeg;base64,")) {
    throw new Error("Sign in the box before saving.");
  }
  if (signature.length < 80 || signature.length > 500_000) throw new Error("Sign in the box before saving.");
  return signature;
}

export function signerNameField(value: unknown): string {
  const name = cleanText(value, 120);
  if (name.length < 2) throw new Error("Type the name of the person signing.");
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(name)) throw new Error("Type the name of the person signing.");
  return name;
}
