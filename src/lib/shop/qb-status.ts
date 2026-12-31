import { partsOrderHasCharges, workOrderHasCharges } from "@/lib/shop/export";
import { round2 } from "@/lib/shop/money";
import type { Job, PartsOrder } from "@/lib/shop/types";

export { voidConfirmText } from "@/lib/shop/decision-apply";

export type QbNotice = "none" | "not-sent" | "sent" | "changed";

function fingerprint(value: unknown): string {
  const raw = JSON.stringify(value);
  let hash = 5381;
  for (let index = 0; index < raw.length; index += 1) hash = Math.imul(hash, 33) ^ raw.charCodeAt(index);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function workOrderQbHash(job: Job): string {
  return fingerprint({
    company: job.company.trim(),
    customerName: job.customerName.trim(),
    phone: job.phone.trim(),
    email: job.email.trim(),
    street: (job.street ?? "").trim(),
    city: (job.city ?? "").trim(),
    state: (job.state ?? "").trim(),
    zip: (job.zip ?? "").trim(),
    contactPhone: (job.contactPhone ?? "").trim(),
    truckMake: (job.truckMake ?? "").trim(),
    truckModel: (job.truckModel ?? "").trim(),
    truckSerial: (job.truckSerial ?? "").trim(),
    truckSubId: (job.truckSubId ?? "").trim(),
    truckMast: (job.truckMast ?? "").trim(),
    truckEngineMake: (job.truckEngineMake ?? "").trim(),
    truckEngineSize: (job.truckEngineSize ?? "").trim(),
    orderType: job.orderType === "pm" ? "pm" : "repair",
    pmPlan: job.orderType === "pm" ? job.pmPlan : null,
    pmChecks: job.orderType === "pm" && job.pmPlan ? job.pmChecks[job.pmPlan] ?? {} : {},
    description: job.description.trim(),
    workNotes: job.workNotes.trim(),
    taxPercent: round2(job.taxPercent),
    status: job.status,
    signerName: job.signerName.trim(),
    labor: job.labor.map((line) => ({
      description: line.description.trim(),
      hours: round2(line.hours),
      rate: round2(line.rate),
    })),
    parts: job.parts.map((line) => ({
      partNumber: line.partNumber.trim(),
      description: line.description.trim(),
      qty: round2(line.qty),
      price: line.noCharge ? 0 : round2(line.price),
      noCharge: line.noCharge === true,
      taxable: line.taxable !== false,
    })),
  });
}

export function partsOrderQbHash(order: PartsOrder): string {
  return fingerprint({
    companyName: order.companyName.trim(),
    phone: order.phone.trim(),
    email: order.email.trim(),
    street: order.street.trim(),
    city: (order.city ?? "").trim(),
    state: order.state.trim(),
    zip: order.zip.trim(),
    contactName: order.contactName.trim(),
    contactPhone: order.contactPhone.trim(),
    truckMake: order.truckMake.trim(),
    truckModel: order.truckModel.trim(),
    truckSerial: order.truckSerial.trim(),
    truckSubId: order.truckSubId.trim(),
    truckMast: order.truckMast.trim(),
    truckEngineMake: order.truckEngineMake.trim(),
    truckEngineSize: order.truckEngineSize.trim(),
    paymentType: order.paymentType,
    paymentDetail: order.paymentDetail,
    status: order.status,
    lines: order.lines.map((line) => ({
      partNumber: line.partNumber.trim(),
      description: line.description.trim(),
      qty: round2(line.qty),
      price: round2(line.price),
    })),
  });
}

export function workOrderQbNotice(job: Job): QbNotice {
  return notice(job.qbSentAt, job.qbSentHash, workOrderQbHash(job), workOrderHasCharges(job));
}

export function partsOrderQbNotice(order: PartsOrder): QbNotice {
  return notice(order.qbSentAt, order.qbSentHash, partsOrderQbHash(order), partsOrderHasCharges(order));
}

function notice(sentAt: string | null, sentHash: string | null, current: string, ready: boolean): QbNotice {
  if (!ready) return "none";
  if (!sentAt) return "not-sent";
  if (sentHash && sentHash !== current) return "changed";
  return "sent";
}
