import { addDays, format, parseISO } from "date-fns";
import {
  customerDisplayName,
  invoiceLabel,
  laborAmount,
  money,
  partAmount,
  partsLabel,
  qbDate,
  round2,
  timeLabel,
  totals,
  jobPmAmount,
} from "@/lib/shop/money";
import type { Company, Job, PartsOrder, ShopSettings } from "@/lib/shop/types";
import { ORDER_TYPE_LABEL, PARTS_STATUS_LABEL, PAYMENT_DETAIL_LABEL, PAYMENT_TYPE_LABEL, PM_CHECK_OPTIONS, PM_LISTS, PM_PLANS } from "@/lib/shop/types";

function cell(value: string | number): string {
  const raw = String(value ?? "").replace(/\r?\n/g, " ").trim();
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function csv(rows: Array<Array<string | number>>): string {
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

export function downloadText(filename: string, content: string, mime = "text/csv"): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function truckMemo(truck: {
  truckMake?: string;
  truckModel?: string;
  truckSerial?: string;
  truckSubId?: string;
  truckMast?: string;
  truckEngineMake?: string;
  truckEngineSize?: string;
}): string {
  return [
    [truck.truckMake?.trim(), truck.truckModel?.trim()].filter(Boolean).join(" "),
    truck.truckSerial?.trim() ? `SN ${truck.truckSerial.trim()}` : "",
    truck.truckSubId?.trim() ? `Sub ${truck.truckSubId.trim()}` : "",
    truck.truckMast?.trim() ? `Mast ${truck.truckMast.trim()}` : "",
    [truck.truckEngineMake?.trim(), truck.truckEngineSize?.trim()].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
}

function addressMemo(street: string, city: string, state: string, zip: string): string {
  return [street.trim(), city.trim(), [state.trim(), zip.trim()].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

function dueDate(iso: string, days: number): string {
  return format(addDays(parseISO(iso), days), "MM/dd/yyyy");
}

function pmItemMarked(job: Job): boolean {
  if (job.orderType !== "pm" || !job.pmPlan) return false;
  const checks = job.pmChecks?.[job.pmPlan] ?? {};
  return PM_LISTS[job.pmPlan].some((item) => Boolean(checks[item]?.status));
}

export function workOrderHasCharges(job: Job): boolean {
  const pm = jobPmAmount(job);
  return pm > 0 || pmItemMarked(job) || job.labor.some((line) => line.hours > 0) || job.parts.some((line) => !line.noCharge && line.qty > 0 && line.price > 0);
}

export function partsOrderHasCharges(order: PartsOrder): boolean {
  return order.lines.some((line) => line.qty > 0 && line.price > 0);
}

function partsCustomerName(order: PartsOrder): string {
  return (order.companyName.trim() || order.contactName.trim() || "Customer").replace(/\s+/g, " ");
}

function partsInvoiceRows(order: PartsOrder): Array<Array<string | number>> {
  const customer = partsCustomerName(order);
  const invoiceDate = qbDate(order.createdAt);
  const net = order.paymentDetail === "net30";
  const terms = net ? "Net 30" : "Due on receipt";
  const truck = truckMemo(order);
  const address = addressMemo(order.street, order.city ?? "", order.state, order.zip);
  const memo = [
    `Ref: ${partsLabel(order.number)}`,
    "Parts only",
    "Open invoice",
    order.contactName.trim() ? `Approval: ${order.contactName.trim()}` : "",
    order.phone.trim() ? `Phone: ${order.phone.trim()}` : "",
    order.contactPhone.trim() ? `Approval phone: ${order.contactPhone.trim()}` : "",
    order.email.trim() ? `Email: ${order.email.trim()}` : "",
    address ? `Address: ${address}` : "",
    truck ? `Truck: ${truck}` : "",
    `Status: ${PARTS_STATUS_LABEL[order.status]}`,
    `Payment: ${PAYMENT_TYPE_LABEL[order.paymentType]} ${PAYMENT_DETAIL_LABEL[order.paymentDetail]}`,
  ]
    .filter(Boolean)
    .join(" | ");
  const rows: Array<Array<string | number>> = [];
  for (const line of order.lines) {
    if (line.qty <= 0 || line.price <= 0) continue;
    const description = [line.partNumber.trim(), line.description.trim()].filter(Boolean).join(" - ");
    rows.push([
      partsLabel(order.number),
      customer,
      invoiceDate,
      net ? dueDate(order.createdAt, 30) : invoiceDate,
      terms,
      memo,
      "Parts",
      description || "Parts",
      round2(line.qty).toFixed(2),
      round2(line.price).toFixed(2),
      partAmount(line).toFixed(2),
      invoiceDate,
    ]);
  }
  return rows;
}

function invoiceRows(job: Job): Array<Array<string | number>> {
  const customer = customerDisplayName(job);
  const invoiceDate = qbDate(job.completedAt ?? job.createdAt);
  const serviceDate = qbDate(job.createdAt);
  const who = job.company.trim() ? job.customerName.trim() : "";
  const address = addressMemo(job.street ?? "", job.city ?? "", job.state ?? "", job.zip ?? "");
  const truck = truckMemo(job);
  const memo = [
    `Ref: ${invoiceLabel(job.number, job.creatorInitials)}`,
    `Type: ${ORDER_TYPE_LABEL[job.orderType === "pm" ? "pm" : "repair"]}`,
    job.status === "completed" ? "Closed" : job.signerName.trim() ? "Signed, not closed" : "Open, not signed",
    who ? `Approval: ${who}` : "",
    job.phone ? `Phone: ${job.phone}` : "",
    (job.contactPhone ?? "").trim() ? `Approval phone: ${job.contactPhone.trim()}` : "",
    job.email ? `Email: ${job.email}` : "",
    address ? `Address: ${address}` : "",
    truck ? `Truck: ${truck}` : "",
    job.description ? `Request: ${job.description}` : "",
    job.workNotes ? `Work: ${job.workNotes}` : "",
    job.signerName.trim() ? `Signed by: ${job.signerName.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const rows: Array<Array<string | number>> = [];
  const pm = jobPmAmount(job);
  if (pm > 0) {
    const plan = PM_PLANS.find((item) => item.id === job.pmPlan);
    rows.push([
      invoiceLabel(job.number, job.creatorInitials),
      customer,
      invoiceDate,
      invoiceDate,
      "Due on receipt",
      memo,
      "Labor",
      plan ? `PM ${plan.label}` : "PM",
      "1.00",
      pm.toFixed(2),
      pm.toFixed(2),
      serviceDate,
    ]);
  }
  if (job.orderType === "pm" && job.pmPlan) {
    const checks = job.pmChecks?.[job.pmPlan] ?? {};
    for (const item of PM_LISTS[job.pmPlan]) {
      const check = checks[item];
      if (!check?.status) continue;
      const label = PM_CHECK_OPTIONS.find((option) => option.id === check.status)?.label ?? "Ok";
      const note = check.note.trim();
      rows.push([
        invoiceLabel(job.number, job.creatorInitials),
        customer,
        invoiceDate,
        invoiceDate,
        "Due on receipt",
        memo,
        "Labor",
        note ? `${item} - ${label} (${note})` : `${item} - ${label}`,
        "1.00",
        "0.00",
        "0.00",
        serviceDate,
      ]);
    }
  }
  for (const line of job.labor) {
    if (line.hours <= 0) continue;
    rows.push([
      invoiceLabel(job.number, job.creatorInitials),
      customer,
      invoiceDate,
      invoiceDate,
      "Due on receipt",
      memo,
      "Labor",
      line.description.trim() || "Labor",
      round2(line.hours).toFixed(2),
      round2(line.rate).toFixed(2),
      laborAmount(line).toFixed(2),
      serviceDate,
    ]);
  }
  for (const line of job.parts) {
    if (line.noCharge || line.qty <= 0 || line.price <= 0) continue;
    const description = [line.partNumber.trim(), line.description.trim()].filter(Boolean).join(" - ");
    rows.push([
      invoiceLabel(job.number, job.creatorInitials),
      customer,
      invoiceDate,
      invoiceDate,
      "Due on receipt",
      memo,
      "Parts",
      description || "Parts",
      round2(line.qty).toFixed(2),
      round2(line.price).toFixed(2),
      partAmount(line).toFixed(2),
      serviceDate,
    ]);
  }
  const bill = totals(job);
  if (bill.tax > 0) {
    rows.push([
      invoiceLabel(job.number, job.creatorInitials),
      customer,
      invoiceDate,
      invoiceDate,
      "Due on receipt",
      memo,
      "Tax",
      `Sales tax ${job.taxPercent}% on parts`,
      "1.00",
      bill.tax.toFixed(2),
      bill.tax.toFixed(2),
      serviceDate,
    ]);
  }
  return rows;
}

const INVOICE_HEADER = [
  "Invoice number",
  "Customer",
  "Invoice date",
  "Due date",
  "Terms",
  "Memo",
  "Item",
  "Item description",
  "Item quantity",
  "Item rate",
  "Item amount",
  "Service date",
];

export function invoicesCsv(jobs: Job[], partsOrders: PartsOrder[] = []): string {
  const body = [
    ...jobs.filter((job) => workOrderHasCharges(job)).flatMap((job) => invoiceRows(job)),
    ...partsOrders.filter((order) => partsOrderHasCharges(order)).flatMap((order) => partsInvoiceRows(order)),
  ];
  return csv([INVOICE_HEADER, ...body]);
}

type CustomerFileRow = {
  name: string;
  company: string;
  email: string;
  phone: string;
  mobile: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  contact: string;
};

function fillCustomer(existing: CustomerFileRow, row: CustomerFileRow) {
  existing.company ||= row.company;
  existing.email ||= row.email;
  existing.phone ||= row.phone;
  existing.mobile ||= row.mobile;
  existing.street ||= row.street;
  existing.city ||= row.city;
  existing.state ||= row.state;
  existing.zip ||= row.zip;
  existing.contact ||= row.contact;
}

export function customersCsv(jobs: Job[], companies: Company[] = [], partsOrders: PartsOrder[] = []): string {
  const byName = new Map<string, CustomerFileRow>();
  const ordered = [...jobs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  for (const job of ordered) {
    const name = customerDisplayName(job);
    byName.set(name, {
      name,
      company: job.company.trim(),
      email: job.email.trim(),
      phone: job.phone.trim(),
      mobile: (job.contactPhone ?? "").trim(),
      street: (job.street ?? "").trim(),
      city: (job.city ?? "").trim(),
      state: (job.state ?? "").trim(),
      zip: (job.zip ?? "").trim(),
      contact: job.company.trim() ? job.customerName.trim() : "",
    });
  }
  for (const company of companies) {
    const name = company.name.trim();
    if (!name) continue;
    const row: CustomerFileRow = {
      name,
      company: name,
      email: company.email.trim(),
      phone: company.phone.trim(),
      mobile: company.contactPhone.trim(),
      street: company.street.trim(),
      city: (company.city ?? "").trim(),
      state: company.state.trim(),
      zip: company.zip.trim(),
      contact: company.contactName.trim(),
    };
    const existing = byName.get(name);
    if (!existing) byName.set(name, row);
    else fillCustomer(existing, row);
  }
  for (const order of partsOrders) {
    if (!order.companyName.trim() && !order.contactName.trim()) continue;
    const name = partsCustomerName(order);
    const row: CustomerFileRow = {
      name,
      company: order.companyName.trim(),
      email: order.email.trim(),
      phone: order.phone.trim(),
      mobile: order.contactPhone.trim(),
      street: order.street.trim(),
      city: (order.city ?? "").trim(),
      state: order.state.trim(),
      zip: order.zip.trim(),
      contact: order.contactName.trim(),
    };
    const existing = byName.get(name);
    if (!existing) byName.set(name, row);
    else fillCustomer(existing, row);
  }
  const rows: Array<Array<string | number>> = [
    ["Name", "Company", "Email", "Phone", "Mobile", "Street", "City", "State", "ZIP", "Notes"],
  ];
  for (const row of byName.values()) {
    rows.push([
      row.name,
      row.company,
      row.email,
      row.phone,
      row.mobile,
      row.street,
      row.city,
      row.state,
      row.zip,
      row.contact ? `Approval: ${row.contact}` : "",
    ]);
  }
  return csv(rows);
}

export function itemsCsv(settings: ShopSettings): string {
  return csv([
    ["Product/Service Name", "Type", "Sales Description", "Sales Price"],
    ["Labor", "Service", "Shop labor", round2(settings.laborRate).toFixed(2)],
    ["Parts", "Non-inventory", "Parts and materials", "0.00"],
  ]);
}

export function invoicePlainText(job: Job, settings: ShopSettings): string {
  const t = totals(job);
  const shop = settings.shopName.trim() || "Service invoice";
  const lines: string[] = [
    shop,
    settings.shopPhone.trim(),
    settings.shopEmail.trim(),
    "",
    `INVOICE ${invoiceLabel(job.number, job.creatorInitials)}`,
    ORDER_TYPE_LABEL[job.orderType === "pm" ? "pm" : "repair"],
    `Taken: ${timeLabel(job.createdAt)}`,
    job.completedAt ? `Closed: ${timeLabel(job.completedAt)}` : job.signerName.trim() ? "Signed, not closed" : "",
    "",
    "Bill to",
    job.company.trim(),
    job.customerName,
    job.phone,
    job.contactPhone?.trim() ? `Approval phone ${job.contactPhone.trim()}` : "",
    job.email,
    [(job.street ?? "").trim(), (job.city ?? "").trim(), (job.state ?? "").trim(), (job.zip ?? "").trim()].filter(Boolean).join(", "),
    "",
  ];
  const truckLines = [
    [(job.truckMake ?? "").trim(), (job.truckModel ?? "").trim()].filter(Boolean).join(" "),
    (job.truckSerial ?? "").trim() ? `Serial ${job.truckSerial.trim()}` : "",
    (job.truckSubId ?? "").trim() ? `Sub ID ${job.truckSubId.trim()}` : "",
    (job.truckMast ?? "").trim() ? `Mast ${job.truckMast.trim()}` : "",
    (job.truckEngineMake ?? "").trim() ? `Engine ${job.truckEngineMake.trim()}` : "",
    (job.truckEngineSize ?? "").trim() ? `Engine size ${job.truckEngineSize.trim()}` : "",
  ].filter(Boolean);
  if (truckLines.length > 0) lines.push("Truck", ...truckLines, "");
  lines.push("Request", job.description);
  if (job.workNotes.trim()) {
    lines.push("", "Work performed", job.workNotes.trim());
  }
  if (job.labor.length > 0) {
    lines.push("", "Labor");
    for (const line of job.labor) {
      if (!line.description.trim() && line.hours <= 0) continue;
      const who = line.addedBy ? ` (${line.addedBy})` : "";
      lines.push(`${line.hours} hr × ${money(line.rate)} — ${money(laborAmount(line))}${who}`);
      if (line.description.trim()) lines.push(line.description.trim());
    }
  }
  if (job.parts.length > 0) {
    lines.push("", "Parts");
    for (const line of job.parts) {
      if (!line.description.trim() && !line.partNumber.trim() && line.qty <= 0) continue;
      const name = [line.partNumber.trim(), line.description.trim()].filter(Boolean).join(" ");
      const who = line.addedBy ? ` (${line.addedBy})` : "";
      if (line.noCharge) lines.push(`${name || "Part"} — ${line.qty} — No charge${who}`);
      else lines.push(`${name || "Part"} — ${line.qty} × ${money(line.price)} — ${money(partAmount(line))}${who}`);
    }
  }
  lines.push(
    "",
    `Subtotal ${money(t.subtotal)}`,
    `Tax (${job.taxPercent}%) ${money(t.tax)}`,
    `Total ${money(t.total)}`,
    "",
    job.signerName.trim() ? `Signed by ${job.signerName.trim()}` : "",
    job.signedAt ? `Signed on device ${timeLabel(job.signedAt)}.` : "",
    "Thank you.",
  );
  return lines.filter((line) => line !== "").join("\n").replace(/\n{3,}/g, "\n\n");
}
