import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { QbNoticeBanner } from "@/components/qb-notice";
import { unpricedPartCount } from "@/lib/shop/books";
import { customersCsv, downloadText, invoicesCsv, itemsCsv, partsOrderHasCharges, workOrderHasCharges } from "@/lib/shop/export";
import { invoiceLabel, partsLabel, timeLabel } from "@/lib/shop/money";
import { partsOrderQbHash, partsOrderQbNotice, workOrderQbHash, workOrderQbNotice, type QbNotice } from "@/lib/shop/qb-status";
import { useShop } from "@/lib/shop/store";
import { PARTS_STATUS_LABEL, STATUS_LABEL } from "@/lib/shop/types";

type Kind = "all" | "finished" | "open" | "parts";

type Row = {
  key: string;
  kind: "work" | "parts";
  id: string;
  title: string;
  who: string;
  detail: string;
  closed: boolean;
  createdAt: string;
  day: string;
  notice: QbNotice;
  sentAt: string | null;
  ready: boolean;
  needsPrice: boolean;
  hash: string;
};

const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "finished", label: "Finished" },
  { id: "open", label: "Open" },
  { id: "parts", label: "Parts only" },
];

function dayOf(iso: string): string {
  return iso.slice(0, 10);
}

export function SendToQb() {
  const jobs = useShop((state) => state.jobs);
  const partsOrders = useShop((state) => state.partsOrders);
  const companies = useShop((state) => state.companies);
  const settings = useShop((state) => state.settings);
  const markQuickBooksSent = useShop((state) => state.markQuickBooksSent);
  const [kind, setKind] = useState<Kind>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const rows = useMemo(() => {
    const work: Row[] = jobs.filter((job) => job.status !== "void").map((job) => ({
      key: `work:${job.id}`,
      kind: "work",
      id: job.id,
      title: invoiceLabel(job.number, job.creatorInitials),
      who: (job.company || job.customerName).trim() || "No company",
      detail: `${STATUS_LABEL[job.status]} · ${job.customerName.trim() || "No contact"}`,
      closed: job.status === "completed",
      createdAt: job.createdAt,
      day: dayOf(job.createdAt),
      notice: workOrderQbNotice(job),
      sentAt: job.qbSentAt,
      ready: workOrderHasCharges(job),
      needsPrice: unpricedPartCount(job.parts) > 0,
      hash: workOrderQbHash(job),
    }));
    const parts: Row[] = partsOrders.map((order) => ({
      key: `parts:${order.id}`,
      kind: "parts",
      id: order.id,
      title: partsLabel(order.number),
      who: order.companyName.trim() || order.contactName.trim() || "No company",
      detail: `${PARTS_STATUS_LABEL[order.status]} · ${order.contactName.trim() || "No contact"}`,
      closed: false,
      createdAt: order.createdAt,
      day: dayOf(order.createdAt),
      notice: partsOrderQbNotice(order),
      sentAt: order.qbSentAt,
      ready: partsOrderHasCharges(order),
      needsPrice: unpricedPartCount(order.lines) > 0,
      hash: partsOrderQbHash(order),
    }));
    return [...work, ...parts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [jobs, partsOrders]);

  const shown = rows.filter((row) => {
    if (kind === "finished" && (row.kind !== "work" || !row.closed)) return false;
    if (kind === "open" && (row.kind !== "work" || row.closed)) return false;
    if (kind === "parts" && row.kind !== "parts") return false;
    if (from && row.day < from) return false;
    if (to && row.day > to) return false;
    return true;
  });

  const selected = shown.filter((row) => picked.includes(row.key) && row.ready);
  const alreadySent = selected.some((row) => row.notice === "sent" || row.notice === "changed");

  function toggle(key: string) {
    setPicked((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  function createFile() {
    if (selected.length === 0) return;
    const jobIds = new Set(selected.filter((row) => row.kind === "work").map((row) => row.id));
    const partIds = new Set(selected.filter((row) => row.kind === "parts").map((row) => row.id));
    const jobRows = jobs.filter((job) => jobIds.has(job.id));
    const partRows = partsOrders.filter((order) => partIds.has(order.id));
    downloadText("bay-desk-invoices.csv", invoicesCsv(jobRows, partRows));
    void markQuickBooksSent(
      jobRows.map((job) => ({ id: job.id, hash: workOrderQbHash(job) })),
      partRows.map((order) => ({ id: order.id, hash: partsOrderQbHash(order) })),
    );
    setPicked([]);
  }

  return (
    <div className="mt-5 grid gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Send to QuickBooks</h2>
        <p className="mt-1 text-sm text-muted">
          Pick the work orders and parts orders to put in the file. A light background means a part on that
          order still has no price. Finished and older ones are the safest, because a later change does not
          update QuickBooks.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Which invoices">
          {KINDS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={kind === option.id}
              onClick={() => setKind(option.id)}
              className={
                kind === option.id
                  ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                  : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
              }
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-ink">From date</span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-ink">To date</span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
            />
          </label>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {shown.length} shown · {selected.length} selected
        </p>
        <button
          type="button"
          className="min-h-11 text-sm font-medium text-ink"
          onClick={() => {
            const ready = shown.filter((row) => row.ready).map((row) => row.key);
            const allOn = ready.length > 0 && ready.every((key) => picked.includes(key));
            setPicked(allOn ? picked.filter((key) => !ready.includes(key)) : [...new Set([...picked, ...ready])]);
          }}
        >
          Select shown
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted">Nothing matches those dates.</p>
      ) : (
        <ul className="search-results">
          {shown.map((row) => {
            const on = picked.includes(row.key);
            return (
              <li key={row.key}>
                <div
                  className={`rounded-xl border px-3 py-3 ${row.needsPrice ? "needs-price border-[#c4a15a] bg-check" : on ? "border-accent bg-surface" : "border-line bg-surface"} ${row.ready ? "" : "opacity-60"}`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5"
                      checked={on}
                      disabled={!row.ready}
                      aria-label={`Select ${row.title}`}
                      onChange={() => toggle(row.key)}
                    />
                    <div className="min-w-0 flex-1">
                      {row.kind === "work" ? (
                        <Link to="/jobs/$jobId" params={{ jobId: row.id }} search={{ from: "send-qb" }} className="font-medium text-ink">
                          {row.title} · {row.who}
                        </Link>
                      ) : (
                        <p className="font-medium text-ink">
                          {row.title} · {row.who}
                        </p>
                      )}
                      <p className="text-sm text-muted">{row.detail}</p>
                      <p className="text-sm text-faint">{timeLabel(row.createdAt)}</p>
                      {row.needsPrice ? <p className="mt-1 text-xs font-medium text-ink">Part with no price</p> : null}
                      {row.ready ? (
                        <QbNoticeBanner compact notice={row.notice} sentAt={row.sentAt} />
                      ) : (
                        <p className="mt-2 text-xs font-medium text-muted">No price yet, so it cannot be sent</p>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {alreadySent ? (
        <p className="text-sm text-danger">
          Some selected invoices were already sent. Importing them again can create a second QuickBooks invoice.
        </p>
      ) : null}
      <Button className="w-full" disabled={selected.length === 0} onClick={createFile}>
        Create QuickBooks file{selected.length > 0 ? ` (${selected.length})` : ""}
      </Button>
      <Button
        variant="secondary"
        className="w-full"
        disabled={jobs.length === 0 && companies.length === 0 && partsOrders.length === 0}
        onClick={() => downloadText("bay-desk-customers.csv", customersCsv(jobs, companies, partsOrders))}
      >
        Download customers
      </Button>
      <Button variant="secondary" className="w-full" onClick={() => downloadText("bay-desk-items.csv", itemsCsv(settings))}>
        Download Labor and Parts items
      </Button>
    </div>
  );
}
