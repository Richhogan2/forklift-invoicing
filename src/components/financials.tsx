import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { type Books, type Frame, companyBooks } from "@/lib/shop/books";
import { money, round2 } from "@/lib/shop/money";
import { type PmBooks, pmBooks } from "@/lib/shop/pm-due";
import { readFinancials } from "@/lib/shop/api";
import { isDemo } from "@/lib/shop/demo";
import { useShop } from "@/lib/shop/store";

const FRAMES: { id: Frame; label: string }[] = [
  { id: "days", label: "Days" },
  { id: "weeks", label: "Weeks" },
  { id: "months", label: "Months" },
];

export function Financials() {
  const role = useShop((state) => state.role);
  const jobs = useShop((state) => state.jobs);
  const partsOrders = useShop((state) => state.partsOrders);
  const purchaseOrders = useShop((state) => state.purchaseOrders);
  const members = useShop((state) => state.members);
  const [frame, setFrame] = useState<Frame>("months");
  const [showZeros, setShowZeros] = useState(false);
  const [books, setBooks] = useState<Books | null>(null);
  const [pm, setPm] = useState<PmBooks | null>(null);
  const [blocked, setBlocked] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (role !== "owner" || isDemo()) return;
    let cancel = false;
    setBlocked(false);
    void readFinancials({ data: frame })
      .then((next) => {
        if (cancel) return;
        setBooks(next.books);
        setPm(next.pm);
      })
      .catch(() => {
        if (!cancel) setBlocked(true);
      });
    return () => {
      cancel = true;
    };
  }, [frame, role]);
  useEffect(() => {
    if (role !== "owner" || !isDemo()) return;
    setBlocked(false);
    setBooks(companyBooks(jobs, partsOrders, frame, new Date(), purchaseOrders, members));
    setPm(pmBooks(jobs));
  }, [frame, role, jobs, partsOrders, purchaseOrders, members]);
  if (role !== "owner" || blocked) {
    return <p className="mt-5 text-sm text-muted">Only an administrator can see financials.</p>;
  }
  if (!books || !pm) return <p className="mt-5 text-sm text-muted">Loading</p>;
  const split = books.labor + books.parts;
  const laborShare = split > 0 ? Math.round((books.labor / split) * 100) : 0;
  const peak = Math.max(1, ...books.buckets.map((bucket) => bucket.labor + bucket.parts + bucket.partsOnly));
  const statusPeak = Math.max(1, ...books.partsStatus.map((slice) => slice.amount));
  const peoplePeak = Math.max(1, ...books.people.map((person) => person.labor + person.parts));

  return (
    <div className="mt-5 grid gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Work orders</h2>
        <p className="mt-1 text-sm text-muted">
          Totals for {books.rangeLabel.toLowerCase()}. Payment stays in QuickBooks. This is what the shop wrote up.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Time frame">
          {FRAMES.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={frame === option.id}
              onClick={() => setFrame(option.id)}
              className={
                frame === option.id
                  ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                  : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
              }
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-3xl font-medium tracking-tight text-ink">{money(books.workTotal)}</p>
        <p className="text-sm text-muted">
          {books.workOrders} work {books.workOrders === 1 ? "order" : "orders"} · {books.finished} finished · {books.open}{" "}
          still open · tax {money(books.tax)}
        </p>
        <div className="mt-4">
          <div className="flex h-4 overflow-hidden rounded-full bg-bg">
            <div className="h-full bg-accent" style={{ width: `${laborShare}%` }} />
            <div className="h-full bg-done" style={{ width: `${100 - laborShare}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <p className="text-sm text-ink">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent" />
              Labor {money(books.labor)}
              <span className="text-muted"> · {laborShare}%</span>
            </p>
            <p className="text-sm text-ink">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-done" />
              Parts {money(books.parts)}
              <span className="text-muted"> · {split > 0 ? 100 - laborShare : 0}%</span>
            </p>
          </div>
        </div>
        <div className="mt-4 flex h-28 items-end gap-1" aria-hidden="true">
          {books.buckets.map((bucket) => {
            const height = ((bucket.labor + bucket.parts) / peak) * 100;
            const laborHeight = bucket.labor + bucket.parts > 0 ? (bucket.labor / (bucket.labor + bucket.parts)) * 100 : 0;
            return (
              <div key={bucket.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end justify-center">
                  <div className="flex w-3 flex-col justify-end overflow-hidden rounded-sm" style={{ height: `${Math.max(bucket.labor + bucket.parts > 0 ? 8 : 0, height)}%` }}>
                    <div className="bg-done" style={{ height: `${100 - laborHeight}%` }} />
                    <div className="bg-accent" style={{ height: `${laborHeight}%` }} />
                  </div>
                </div>
                <span className="text-[10px] text-faint">{bucket.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">By person</h2>
        <p className="mt-1 text-sm text-muted">
          Labor and parts on work orders opened in {books.rangeLabel.toLowerCase()}. The initials are who added the line, not who opened the invoice. Purchase orders stay separate.
        </p>
        {books.people.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No labor, parts, or purchase orders in this period.</p>
        ) : (
          <div className="mt-4 grid gap-4">
            {books.people.map((person) => {
              const worked = person.labor + person.parts;
              const width = peoplePeak > 0 ? Math.max(worked > 0 ? 8 : 0, Math.round((worked / peoplePeak) * 100)) : 0;
              const title = person.code === "shop" || person.code === "unknown" ? person.name : `${person.code} · ${person.name}`;
              return (
                <div key={person.code}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-ink">{title}</span>
                    <span className="text-ink">{money(worked > 0 ? worked : person.purchaseTotal)}</span>
                  </div>
                  <p className="text-xs text-muted">
                    {person.hours} hr · labor {money(person.labor)} · parts {money(person.parts)}
                    {person.purchaseOrders > 0
                      ? ` · ${person.purchaseOrders} ${person.purchaseOrders === 1 ? "PO" : "POs"} ${money(person.purchaseTotal)}`
                      : ""}
                  </p>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg">
                    <div className="h-full bg-accent" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Planned maintenance</h2>
        <p className="mt-1 text-3xl font-medium tracking-tight text-ink">{pm.trucks}</p>
        <p className="text-sm text-muted">{pm.trucks === 1 ? "truck has" : "trucks have"} had a PM. Trucks never serviced for a PM are not included.</p>
        <div className="mt-4 grid gap-3">
          <MoneyBar label="Open" detail={`${pm.openInvoices} ${pm.openInvoices === 1 ? "invoice" : "invoices"}`} amount={pm.openMoney} total={pm.openMoney + pm.closedMoney} />
          <MoneyBar label="Closed" detail={`${pm.closedInvoices} ${pm.closedInvoices === 1 ? "invoice" : "invoices"}`} amount={pm.closedMoney} total={pm.openMoney + pm.closedMoney} />
        </div>
        <h3 className="mt-4 text-sm font-medium text-ink">Lift type</h3>
        <div className="mt-2 grid gap-3">
          {pm.types.map((item) => (
            <MoneyBar key={item.id} label={item.label} detail={`${item.trucks} ${item.trucks === 1 ? "truck" : "trucks"}`} amount={item.money} total={Math.max(pm.openMoney + pm.closedMoney, 1)} />
          ))}
        </div>
        <h3 className="mt-4 text-sm font-medium text-ink">Since the last closed PM</h3>
        <div className="mt-2 grid gap-3">
          {pm.frames.map((item) => (
            <MoneyBar
              key={item.id}
              label={item.label}
              detail={`${item.trucks} ${item.trucks === 1 ? "truck" : "trucks"}`}
              amount={item.money}
              total={Math.max(...pm.frames.map((frameRow) => frameRow.money), 1)}
              tone={item.id === "overdue" ? "overdue" : item.id === "due" ? "due" : "plain"}
            />
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-danger bg-required p-4">
        <button type="button" className="w-full text-left" onClick={() => setShowZeros(true)}>
          <p className="text-sm font-medium text-danger">Parts still at $0</p>
          <p className="mt-1 text-3xl font-medium text-ink">{books.zeroOrders}</p>
          <p className="text-sm text-muted">
            {books.zeroOrders === 1 ? "order has" : "orders have"} a part with no price · {books.zeroLines}{" "}
            {books.zeroLines === 1 ? "line" : "lines"} in {books.rangeLabel.toLowerCase()}. Tap to open them.
          </p>
        </button>
      </section>
      {showZeros ? (
        <div className="fixed inset-0 z-40 bg-[#10212c]/40" onClick={() => setShowZeros(false)}>
          <div
            className="sheet rounded-xl border border-line bg-surface p-4"
            role="dialog"
            aria-label="Orders with a part at zero"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-ink">Parts with no price</h2>
              <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center" aria-label="Close" onClick={() => setShowZeros(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-muted">Open an order to add the missing price.</p>
            {books.zeroBills.length === 0 ? (
              <p className="mt-4 text-sm text-muted">None in {books.rangeLabel.toLowerCase()}.</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {books.zeroBills.map((bill) => (
                  <li key={`${bill.kind}:${bill.id}`}>
                    {bill.kind === "job" ? (
                      <Link
                        to="/jobs/$jobId"
                        params={{ jobId: bill.id }}
                        search={{ from: "financials" }}
                        className="block rounded-xl border border-[#c4a15a] bg-check px-3 py-3 text-sm font-medium text-ink"
                      >
                        {bill.title} · {bill.who}
                        <span className="mt-1 block font-normal text-muted">{bill.lines} at $0 · work order</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="block w-full rounded-xl border border-[#c4a15a] bg-check px-3 py-3 text-left text-sm font-medium text-ink"
                        onClick={() => {
                          void navigate({ to: "/", search: { tab: "find-parts", order: bill.id, list: null } });
                        }}
                      >
                        {bill.title} · {bill.who}
                        <span className="mt-1 block font-normal text-muted">{bill.lines} at $0 · parts order</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Cost versus billed</h2>
        <p className="mt-1 text-sm text-muted">
          Company cost against the billed price on parts orders and purchase orders in {books.rangeLabel.toLowerCase()}. Parts written on a work order are not here, because those lines have no company cost.
        </p>
        <div className="mt-4 grid gap-4">
          <SpreadRow label="Parts orders" count={books.partsOnlyCount} billed={books.partsOnlyTotal} cost={books.partsOnlyCost} />
          <SpreadRow label="Purchase orders" count={books.poCount} billed={books.poBilled} cost={books.poCost} />
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Parts only</h2>
        <p className="mt-1 text-sm text-muted">
          {money(books.partsOnlyTotal)} across {books.partsOnlyCount} {books.partsOnlyCount === 1 ? "order" : "orders"}, grouped by the status you set.
        </p>
        <div className="mt-3 grid gap-3">
          {books.partsStatus.map((slice) => (
            <div key={slice.status}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-ink">{slice.label}</span>
                <span className="text-muted">
                  {slice.count} · {money(slice.amount)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg">
                <div className="h-full bg-accent" style={{ width: `${(slice.amount / statusPeak) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {books.terms.map((term) => (
            <div key={term.detail} className="rounded-xl border border-line bg-bg px-2 py-2">
              <p className="text-xs text-muted">{term.label}</p>
              <p className="mt-1 text-sm font-medium text-ink">{money(term.amount)}</p>
              <p className="text-xs text-faint">{term.count}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SpreadRow({ label, count, billed, cost }: { label: string; count: number; billed: number; cost: number }) {
  const margin = round2(billed - cost);
  const percent = billed > 0 ? Math.round((margin / billed) * 100) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-muted">{count}</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <div>
          <p className="text-xs text-muted">Company cost</p>
          <p className="text-sm font-medium text-ink">{money(cost)}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Billed</p>
          <p className="text-sm font-medium text-ink">{money(billed)}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Margin</p>
          <p className="text-sm font-medium text-ink">
            {money(margin)}
            {percent == null ? "" : ` · ${percent}%`}
          </p>
        </div>
      </div>
    </div>
  );
}

function MoneyBar({
  label,
  detail,
  amount,
  total,
  tone = "plain",
}: {
  label: string;
  detail: string;
  amount: number;
  total: number;
  tone?: "plain" | "due" | "overdue";
}) {
  const width = total > 0 ? Math.max(amount > 0 ? 8 : 0, Math.round((amount / total) * 100)) : 0;
  const fill = tone === "overdue" ? "bg-[#e7b2ac]" : tone === "due" ? "bg-[#8eb4cc]" : "bg-accent";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-ink">{money(amount)}</span>
      </div>
      <p className="text-xs text-muted">{detail}</p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg">
        <div className={`h-full ${fill}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
