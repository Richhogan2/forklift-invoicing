import { useMemo, useState } from "react";
import { Field, TextInput } from "@/components/ui";
import { useShop } from "@/lib/shop/store";
import type { Company, Job, PartsOrder } from "@/lib/shop/types";

export type TruckPick = {
  make: string;
  model: string;
  serial: string;
  subId: string;
  mast: string;
  engineMake: string;
  engineSize: string;
};

export type CustomerPick = {
  name: string;
  phone: string;
  email: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  contactName: string;
  contactPhone: string;
  contacts: { name: string; phone: string }[];
  trucks: TruckPick[];
};

type CustomerRow = CustomerPick & { key: string };

function newestJob(jobs: Job[]) {
  return [...jobs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function firstFilled(values: string[]) {
  return values.map((value) => value.trim()).find(Boolean) ?? "";
}

function customersFrom(companies: Company[], jobs: Job[], orders: PartsOrder[]): CustomerRow[] {
  const grouped = new Map<string, { name: string; jobs: Job[]; orders: PartsOrder[]; saved: Company | null }>();
  for (const company of companies) {
    const name = company.name.trim();
    if (!name) continue;
    grouped.set(name.toLowerCase(), { name, jobs: [], orders: [], saved: company });
  }
  for (const job of jobs) {
    const name = (job.company ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const row = grouped.get(key) ?? { name, jobs: [], orders: [], saved: null };
    row.jobs.push(job);
    grouped.set(key, row);
  }
  for (const order of orders) {
    const name = order.companyName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const row = grouped.get(key) ?? { name, jobs: [], orders: [], saved: null };
    row.orders.push(order);
    grouped.set(key, row);
  }
  return [...grouped.values()]
    .map((row) => {
      const jobs = newestJob(row.jobs);
      const contacts: { name: string; phone: string }[] = [];
      const seen = new Set<string>();
      const addContact = (name: string, phone: string) => {
        if (!name && !phone) return;
        const key = `${name.toLowerCase()}|${phone}`;
        if (seen.has(key)) return;
        seen.add(key);
        contacts.push({ name, phone });
      };
      if (row.saved) addContact(row.saved.contactName.trim(), row.saved.contactPhone.trim());
      for (const job of jobs) addContact(job.customerName.trim(), (job.contactPhone ?? "").trim());
      for (const order of row.orders) addContact(order.contactName.trim(), order.contactPhone.trim());
      const trucks: TruckPick[] = [];
      const truckSeen = new Set<string>();
      for (const job of jobs) {
        const truck: TruckPick = {
          make: (job.truckMake ?? "").trim(),
          model: (job.truckModel ?? "").trim(),
          serial: (job.truckSerial ?? "").trim(),
          subId: (job.truckSubId ?? "").trim(),
          mast: (job.truckMast ?? "").trim(),
          engineMake: (job.truckEngineMake ?? "").trim(),
          engineSize: (job.truckEngineSize ?? "").trim(),
        };
        if (!truck.make && !truck.model && !truck.serial) continue;
        const key = `${truck.make}|${truck.model}|${truck.serial}`.toLowerCase();
        if (truckSeen.has(key)) continue;
        truckSeen.add(key);
        trucks.push(truck);
      }
      for (const order of row.orders) {
        const truck: TruckPick = {
          make: (order.truckMake ?? "").trim(),
          model: (order.truckModel ?? "").trim(),
          serial: (order.truckSerial ?? "").trim(),
          subId: (order.truckSubId ?? "").trim(),
          mast: (order.truckMast ?? "").trim(),
          engineMake: (order.truckEngineMake ?? "").trim(),
          engineSize: (order.truckEngineSize ?? "").trim(),
        };
        if (!truck.make && !truck.model && !truck.serial) continue;
        const key = `${truck.make}|${truck.model}|${truck.serial}`.toLowerCase();
        if (truckSeen.has(key)) continue;
        truckSeen.add(key);
        trucks.push(truck);
      }
      const contact = contacts[0] ?? { name: "", phone: "" };
      return {
        key: row.name.toLowerCase(),
        name: row.saved?.name || row.name,
        phone: row.saved?.phone.trim() || firstFilled([...jobs.map((job) => job.phone), ...row.orders.map((order) => order.phone)]),
        email: row.saved?.email.trim() || firstFilled([...jobs.map((job) => job.email), ...row.orders.map((order) => order.email)]),
        street: row.saved?.street.trim() || firstFilled([...jobs.map((job) => job.street), ...row.orders.map((order) => order.street)]),
        city: row.saved?.city?.trim() || firstFilled([...jobs.map((job) => job.city ?? ""), ...row.orders.map((order) => order.city ?? "")]),
        state: row.saved?.state.trim() || firstFilled([...jobs.map((job) => job.state), ...row.orders.map((order) => order.state)]),
        zip: row.saved?.zip.trim() || firstFilled([...jobs.map((job) => job.zip), ...row.orders.map((order) => order.zip)]),
        contactName: contact.name,
        contactPhone: contact.phone,
        contacts,
        trucks,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function CustomerSource({
  mode,
  onMode,
  onSelect,
}: {
  mode: "new" | "existing";
  onMode: (mode: "new" | "existing") => void;
  onSelect: (customer: CustomerPick) => void;
}) {
  const companies = useShop((state) => state.companies);
  const jobs = useShop((state) => state.jobs);
  const orders = useShop((state) => state.partsOrders);
  const [query, setQuery] = useState("");
  const customers = useMemo(() => customersFrom(companies, jobs, orders), [companies, jobs, orders]);
  const typed = query.trim().toLowerCase();
  const shown = customers.filter((customer) => !typed || customer.name.toLowerCase().includes(typed));

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Customer">
        {(["existing", "new"] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={mode === option}
            onClick={() => onMode(option)}
            className={
              mode === option
                ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
            }
          >
            {option === "existing" ? "Existing" : "New"}
          </button>
        ))}
      </div>
      {mode === "existing" ? (
        <>
          <Field label="Search customer">
            <TextInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
              placeholder="Company name"
              enterKeyHint="search"
            />
          </Field>
          {shown.length === 0 ? (
            <p className="text-sm text-muted">
              {customers.length === 0 ? "No customers yet. Tap New to enter one." : "No customers match that search."}
            </p>
          ) : (
            <ul className="search-results max-h-64 overflow-auto">
              {shown.map((customer) => (
                <li key={customer.key}>
                  <button
                    type="button"
                    className="min-h-16 w-full rounded-xl border border-line bg-surface px-4 py-3 text-left"
                    onClick={() => onSelect(customer)}
                  >
                    <p className="font-medium text-ink">{customer.name}</p>
                    <p className="text-sm text-muted">
                      {[customer.contactName, customer.phone || customer.contactPhone, customer.city, customer.state]
                        .filter(Boolean)
                        .join(" · ") || "No contact yet"}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">Enter the company and approval personnel for this order.</p>
      )}
    </div>
  );
}
