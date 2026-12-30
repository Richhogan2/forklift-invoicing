import type { Company, Job, PartsOrder } from "./types.ts";

export type CompanyListItem = {
  key: string;
  name: string;
  jobs: Job[];
  partsOrders: PartsOrder[];
  saved: Company | null;
};

export type CompanyContact = { name: string; phone: string };

export type CompanyTruck = {
  make: string;
  model: string;
  serial: string;
  subId: string;
  mast: string;
  engineMake: string;
  engineSize: string;
};

function newest<T extends { createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function firstFilled(values: string[]): string {
  return values.map((value) => value.trim()).find(Boolean) ?? "";
}

export function companyList(jobs: Job[], saved: Company[], partsOrders: PartsOrder[]): CompanyListItem[] {
  const grouped = new Map<string, CompanyListItem>();
  const rowFor = (name: string) => {
    const key = name.toLowerCase();
    const row = grouped.get(key) ?? { key, name, jobs: [], partsOrders: [], saved: null };
    grouped.set(key, row);
    return row;
  };
  for (const company of saved) {
    const name = company.name.trim();
    if (!name) continue;
    const row = rowFor(name);
    row.name = company.name.trim();
    row.saved = company;
  }
  for (const job of jobs) {
    const name = (job.company ?? "").trim();
    if (!name) continue;
    rowFor(name).jobs.push(job);
  }
  for (const order of partsOrders) {
    const name = order.companyName.trim();
    if (!name) continue;
    rowFor(name).partsOrders.push(order);
  }
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function statesFor(company: CompanyListItem): string[] {
  return [
    company.saved?.state ?? "",
    ...company.jobs.map((job) => job.state ?? ""),
    ...company.partsOrders.map((order) => order.state),
  ]
    .map((value) => value.trim())
    .filter(Boolean);
}

export function companyStates(company: CompanyListItem): string {
  return [...new Set(statesFor(company).map((value) => value.toUpperCase()))].join(", ");
}

export type CompanySearchBy = "name" | "state" | "contact" | "phone";

export const COMPANY_SEARCH_OPTIONS: { id: CompanySearchBy; label: string }[] = [
  { id: "name", label: "Name" },
  { id: "state", label: "State" },
  { id: "contact", label: "Contact" },
  { id: "phone", label: "Phone" },
];

function digits(value: string) {
  return value.replace(/\D/g, "");
}

function contactsFor(company: CompanyListItem): string[] {
  return [
    company.saved?.contactName ?? "",
    ...company.jobs.map((job) => job.customerName),
    ...company.partsOrders.map((order) => order.contactName),
  ];
}

function phonesFor(company: CompanyListItem): string[] {
  return [
    company.saved?.phone ?? "",
    company.saved?.contactPhone ?? "",
    ...company.jobs.flatMap((job) => [job.phone, job.contactPhone ?? ""]),
    ...company.partsOrders.flatMap((order) => [order.phone, order.contactPhone]),
  ];
}

export function filterCompanies(
  companies: CompanyListItem[],
  by: CompanySearchBy,
  query: string,
): CompanyListItem[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return companies;
  return companies.filter((company) => {
    if (by === "name") return company.name.toLowerCase().includes(typed);
    if (by === "state") return statesFor(company).some((value) => value.toLowerCase().includes(typed));
    if (by === "contact") return contactsFor(company).some((value) => value.toLowerCase().includes(typed));
    const typedDigits = digits(typed);
    return phonesFor(company).some((phone) => {
      if (phone.toLowerCase().includes(typed)) return true;
      return typedDigits.length >= 3 && digits(phone).includes(typedDigits);
    });
  });
}

export function companyTrucks(company: CompanyListItem): CompanyTruck[] {
  const trucks: CompanyTruck[] = [];
  const seen = new Set<string>();
  const add = (truck: CompanyTruck) => {
    const make = truck.make.trim();
    const model = truck.model.trim();
    const serial = truck.serial.trim();
    if (!make && !model && !serial) return;
    const key = `${make}|${model}|${serial}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    trucks.push({
      make,
      model,
      serial,
      subId: truck.subId.trim(),
      mast: truck.mast.trim(),
      engineMake: truck.engineMake.trim(),
      engineSize: truck.engineSize.trim(),
    });
  };
  for (const job of company.jobs) {
    add({
      make: job.truckMake ?? "",
      model: job.truckModel ?? "",
      serial: job.truckSerial ?? "",
      subId: job.truckSubId ?? "",
      mast: job.truckMast ?? "",
      engineMake: job.truckEngineMake ?? "",
      engineSize: job.truckEngineSize ?? "",
    });
  }
  for (const order of company.partsOrders) {
    add({
      make: order.truckMake,
      model: order.truckModel,
      serial: order.truckSerial,
      subId: order.truckSubId,
      mast: order.truckMast,
      engineMake: order.truckEngineMake,
      engineSize: order.truckEngineSize,
    });
  }
  return trucks;
}

export function companyDetails(company: CompanyListItem): {
  phone: string;
  email: string;
  address: string;
  contacts: CompanyContact[];
  jobs: Job[];
  partsOrders: PartsOrder[];
} {
  const jobs = newest(company.jobs);
  const partsOrders = newest(company.partsOrders);
  const saved = company.saved;
  const phone = saved?.phone.trim() || firstFilled([...jobs.map((job) => job.phone), ...partsOrders.map((order) => order.phone)]);
  const email = saved?.email.trim() || firstFilled([...jobs.map((job) => job.email), ...partsOrders.map((order) => order.email)]);
  const street = saved?.street.trim() || firstFilled([...jobs.map((job) => job.street), ...partsOrders.map((order) => order.street)]);
  const city = saved?.city?.trim() || firstFilled([...jobs.map((job) => job.city ?? ""), ...partsOrders.map((order) => order.city ?? "")]);
  const state = saved?.state.trim() || firstFilled([...jobs.map((job) => job.state), ...partsOrders.map((order) => order.state)]);
  const zip = saved?.zip.trim() || firstFilled([...jobs.map((job) => job.zip), ...partsOrders.map((order) => order.zip)]);
  const contacts: CompanyContact[] = [];
  const seen = new Set<string>();
  const add = (name: string, phoneNumber: string) => {
    const cleanName = name.trim();
    const cleanPhone = phoneNumber.trim();
    if (!cleanName && !cleanPhone) return;
    const key = `${cleanName.toLowerCase()}|${cleanPhone}`;
    if (seen.has(key)) return;
    seen.add(key);
    contacts.push({ name: cleanName, phone: cleanPhone });
  };
  if (saved) add(saved.contactName, saved.contactPhone);
  for (const job of jobs) add(job.customerName, job.contactPhone ?? "");
  for (const order of partsOrders) add(order.contactName, order.contactPhone);
  return {
    phone,
    email,
    address: [street, city, state, zip].filter(Boolean).join(", "),
    contacts,
    jobs,
    partsOrders,
  };
}
