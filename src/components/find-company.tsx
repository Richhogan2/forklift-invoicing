import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Field, TextInput } from "@/components/ui";
import {
  COMPANY_SEARCH_OPTIONS,
  companyDetails,
  companyList,
  companyStates,
  companyTrucks,
  filterCompanies,
  type CompanySearchBy,
} from "@/lib/shop/company-search";
import { techCanSeeJob } from "@/lib/shop/assign";
import { invoiceLabel, partsLabel } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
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

export function FindCompany() {
  const jobs = useShop((state) => state.jobs);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const savedCompanies = useShop((state) => state.companies);
  const partsOrders = useShop((state) => state.partsOrders);
  const [searchBy, setSearchBy] = useState<CompanySearchBy>("name");
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [trucksOpen, setTrucksOpen] = useState(false);
  const companies = useMemo(
    () => companyList(jobs.filter((job) => techCanSeeJob(job, userId, role)), savedCompanies, partsOrders),
    [jobs, userId, role, savedCompanies, partsOrders],
  );
  const shown = filterCompanies(companies, searchBy, query);
  const selected = selectedKey ? companies.find((company) => company.key === selectedKey) : undefined;

  if (selected) {
    const details = companyDetails(selected);
    const trucks = companyTrucks(selected);
    const count = details.jobs.length;
    return (
      <div className="mt-5 grid gap-4">
        <button
          type="button"
          className="min-h-11 self-start text-sm font-medium text-ink"
          onClick={() => {
            setTrucksOpen(false);
            setSelectedKey(null);
          }}
        >
          Back to companies
        </button>
        <article className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-lg font-medium text-ink">{selected.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {count} {count === 1 ? "invoice" : "invoices"}
            {details.partsOrders.length > 0
              ? ` · ${details.partsOrders.length} ${details.partsOrders.length === 1 ? "parts order" : "parts orders"}`
              : ""}
          </p>
          <dl className="mt-4 grid gap-3 text-sm">
            <Detail label="Company phone number" value={details.phone} />
            <Detail label="Company email" value={details.email} />
            <Detail label="Address" value={details.address} />
          </dl>
          <h3 className="mt-5 text-sm font-medium text-ink">Approval personnel</h3>
          {details.contacts.length === 0 ? (
            <p className="mt-1 text-sm text-muted">No approval personnel saved for this company.</p>
          ) : (
            <ul className="mt-2 grid gap-2">
              {details.contacts.map((contact) => (
                <li key={`${contact.name}|${contact.phone}`} className="text-sm text-ink">
                  <p>{contact.name || "No name"}</p>
                  {contact.phone ? <p className="text-muted">{contact.phone}</p> : null}
                </li>
              ))}
            </ul>
          )}
          {trucks.length > 0 ? (
            <div className="mt-5">
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between rounded-xl border border-line bg-bg px-4 text-left text-sm font-medium text-ink"
                aria-expanded={trucksOpen}
                onClick={() => setTrucksOpen((open) => !open)}
              >
                <span>
                  {trucks.length} {trucks.length === 1 ? "truck" : "trucks"}
                </span>
                <span className="text-muted">{trucksOpen ? "Hide" : "Show"}</span>
              </button>
              {trucksOpen ? (
                <ul className="mt-2 grid max-h-80 gap-2 overflow-auto">
                  {trucks.map((truck) => (
                    <li
                      key={`${truck.make}|${truck.model}|${truck.serial}`}
                      className="rounded-xl border border-line bg-bg px-4 py-3 text-sm"
                    >
                      <p className="font-medium text-ink">
                        {[truck.make, truck.model].filter(Boolean).join(" ") || "Truck"}
                      </p>
                      <p className="mt-1 text-muted">
                        {truck.serial ? `Serial ${truck.serial}` : "No serial"}
                        {truck.subId ? ` · Sub ID ${truck.subId}` : ""}
                      </p>
                      {truck.mast || truck.engineMake || truck.engineSize ? (
                        <p className="text-muted">
                          {[
                            truck.mast && `Mast ${truck.mast}`,
                            [truck.engineMake, truck.engineSize].filter(Boolean).join(" "),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </article>
        {details.jobs.length > 0 ? (
          <ul className="search-results">
            {details.jobs.map((job) => (
              <li key={job.id}>
                <Link
                  to="/jobs/$jobId"
                  params={{ jobId: job.id }}
                  search={{ from: "find-company" }}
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
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Search by">
        {COMPANY_SEARCH_OPTIONS.map((option) => (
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
      <Field label={COMPANY_SEARCH_OPTIONS.find((option) => option.id === searchBy)?.label ?? "Search"}>
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={
            searchBy === "name"
              ? "Type a company name"
              : searchBy === "state"
                ? "Type a state"
                : searchBy === "contact"
                  ? "Type a contact name"
                  : "Type a phone number"
          }
          inputMode={searchBy === "phone" ? "tel" : "text"}
          autoComplete={searchBy === "name" ? "organization" : searchBy === "state" ? "address-level1" : "off"}
        />
      </Field>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">
          {companies.length === 0 ? "No companies yet." : "No companies match that search."}
        </p>
      ) : (
        <ul className="search-results">
          {shown.map((company) => (
            <li key={company.key}>
              <button
                type="button"
                className="min-h-16 w-full rounded-xl border border-line bg-surface px-4 py-3 text-left"
                onClick={() => {
                  setTrucksOpen(false);
                  setSelectedKey(company.key);
                }}
              >
                <p className="font-medium text-ink">{company.name}</p>
                <p className="text-sm text-muted">
                  {companyStates(company) || "No state"} · {company.jobs.length}{" "}
                  {company.jobs.length === 1 ? "invoice" : "invoices"} · {companyTrucks(company).length}{" "}
                  {companyTrucks(company).length === 1 ? "truck" : "trucks"}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
