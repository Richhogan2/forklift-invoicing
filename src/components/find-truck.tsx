import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Field, TextInput } from "@/components/ui";
import { techCanSeeJob } from "@/lib/shop/assign";
import { invoiceLabel, partsLabel } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import {
  TRUCK_SEARCH_OPTIONS,
  filterTrucks,
  truckDetails,
  truckList,
  type TruckSearchBy,
} from "@/lib/shop/truck-search";
import { PARTS_STATUS_LABEL, STATUS_LABEL } from "@/lib/shop/types";

function Detail({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </div>
  );
}

export function FindTruck() {
  const jobs = useShop((state) => state.jobs);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const partsOrders = useShop((state) => state.partsOrders);
  const [searchBy, setSearchBy] = useState<TruckSearchBy>("make");
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const trucks = useMemo(
    () => truckList(jobs.filter((job) => techCanSeeJob(job, userId, role)), partsOrders),
    [jobs, userId, role, partsOrders],
  );
  const shown = filterTrucks(trucks, searchBy, query);
  const selected = selectedKey ? trucks.find((truck) => truck.key === selectedKey) : undefined;

  if (selected) {
    const details = truckDetails(selected);
    const title = [selected.make, selected.model].filter(Boolean).join(" ") || "Truck";
    const count = details.jobs.length;
    return (
      <div className="mt-5 grid gap-4">
        <button
          type="button"
          className="min-h-11 self-start text-sm font-medium text-ink"
          onClick={() => setSelectedKey(null)}
        >
          Back to trucks
        </button>
        <article className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-lg font-medium text-ink">{title}</h2>
          <p className="mt-1 text-sm text-muted">
            {count} {count === 1 ? "invoice" : "invoices"}
            {details.partsOrders.length > 0
              ? ` · ${details.partsOrders.length} ${details.partsOrders.length === 1 ? "parts order" : "parts orders"}`
              : ""}
          </p>
          <dl className="mt-4 grid gap-3 text-sm">
            <Detail label="Truck make" value={selected.make} />
            <Detail label="Truck model" value={selected.model} />
            <Detail label="Truck serial #" value={selected.serial} />
            <Detail label="Truck Sub ID #" value={details.subId} />
            <Detail label="Truck Mast #" value={details.mast} />
            <Detail label="Truck Engine Make" value={details.engineMake} />
            <Detail label="Truck Engine Size" value={details.engineSize} />
            <Detail label="Company" value={details.companies.join(", ")} />
          </dl>
        </article>
        {details.jobs.length > 0 ? (
          <ul className="search-results">
            {details.jobs.map((job) => (
              <li key={job.id}>
                <Link
                  to="/jobs/$jobId"
                  params={{ jobId: job.id }}
                  search={{ from: "find-truck" }}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
                >
                  <span className="font-medium text-ink">{invoiceLabel(job.number, job.creatorInitials)}</span>
                  <span className="text-muted">{STATUS_LABEL[job.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {details.partsOrders.length > 0 ? (
          <ul className="search-results">
            {details.partsOrders.map((order) => (
              <li
                key={order.id}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
              >
                <span className="font-medium text-ink">{partsLabel(order.number)}</span>
                <span className="text-muted">{PARTS_STATUS_LABEL[order.status] ?? "Not ordered"}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-5 grid gap-4">
      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Search by">
        {TRUCK_SEARCH_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={searchBy === option.id}
            onClick={() => {
              setSearchBy(option.id);
              setQuery("");
            }}
            className={
              searchBy === option.id
                ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      <Field label={TRUCK_SEARCH_OPTIONS.find((option) => option.id === searchBy)?.label ?? "Search"}>
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={
            searchBy === "make" ? "Type a make" : searchBy === "model" ? "Type a model" : "Type a serial number"
          }
        />
      </Field>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">
          {trucks.length === 0 ? "No trucks yet." : "No trucks match that search."}
        </p>
      ) : (
        <ul className="search-results">
          {shown.map((truck) => {
            const title = [truck.make, truck.model].filter(Boolean).join(" ") || "Truck";
            return (
              <li key={truck.key}>
                <button
                  type="button"
                  className="min-h-16 w-full rounded-xl border border-line bg-surface px-4 py-3 text-left"
                  onClick={() => setSelectedKey(truck.key)}
                >
                  <p className="font-medium text-ink">{title}</p>
                  <p className="text-sm text-muted">
                    {truck.serial ? `Serial ${truck.serial}` : "No serial"} · {truck.jobs.length}{" "}
                    {truck.jobs.length === 1 ? "invoice" : "invoices"}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
