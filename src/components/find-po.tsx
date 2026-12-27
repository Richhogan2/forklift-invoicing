import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Field, TextArea } from "@/components/ui";
import { WorkOrderPicker } from "@/components/work-order-picker";
import { decimalText } from "@/lib/shop/fields";
import { invoiceLabel, companyCost, money, poLabel, round2, timeLabel } from "@/lib/shop/money";
import { DocLogList } from "@/components/doc-log";
import { MarkupPrice, type MarkupValue } from "@/components/markup-price";
import { useShop } from "@/lib/shop/store";
import { STATUS_LABEL, type PoStatus, type PurchaseOrder } from "@/lib/shop/types";

type Filter = "all" | PoStatus;

export function FindPo() {
  const orders = useShop((state) => state.purchaseOrders);
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const visible = orders.filter((po) => (filter === "all" ? true : po.status === filter));
  const counts = {
    all: orders.length,
    open: orders.filter((po) => po.status === "open").length,
    closed: orders.filter((po) => po.status === "closed").length,
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        {(["all", "open", "closed"] as const).map((option) => {
          const selected = filter === option;
          const label = option === "all" ? "All" : option === "open" ? "Open" : "Closed";
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(option)}
              className={
                selected
                  ? "min-h-11 rounded-full bg-accent px-4 text-sm font-medium text-accent-fg"
                  : "min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink"
              }
            >
              {label} {counts[option]}
            </button>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          {orders.length === 0 ? "No purchase orders yet." : "Nothing matches this filter."}
        </p>
      ) : (
        <div className="mt-4 grid gap-2">
          {visible.map((po) => (
            <article key={po.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-mono text-xs font-medium text-muted">{poLabel(po.number, po.creatorInitials)}</p>
                <span className="text-xs font-medium text-ink">{po.status === "open" ? "Open" : "Closed"}</span>
              </div>
              {editing === po.id ? (
                <PoEditor po={po} onDone={() => setEditing(null)} />
              ) : (
                <>
                  <p className="mt-2 text-ink">{po.description}</p>
                  <PoMoney po={po} />
                  <PoLink jobId={po.jobId} />
                  <p className="mt-2 text-sm text-faint">{timeLabel(po.createdAt)}</p>
                  <DocLogList log={po.log} />
                  <Button variant="secondary" className="mt-3" onClick={() => setEditing(po.id)}>
                    Edit
                  </Button>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function PoLink({ jobId }: { jobId: string | null }) {
  const job = useShop((state) => state.jobs.find((item) => item.id === jobId));
  if (!jobId) return <p className="mt-1 text-sm text-muted">No work order linked</p>;
  if (!job) return <p className="mt-1 text-sm text-muted">Linked work order was removed</p>;
  return (
    <p className="mt-2 text-sm text-muted">
      <Link
        to="/jobs/$jobId"
        params={{ jobId: job.id }}
        search={{ from: "find-po" }}
        className="inline-flex min-h-11 items-center font-medium text-ink underline"
      >
        {invoiceLabel(job.number, job.creatorInitials)}
      </Link>
      <span>
        {" "}
        · {STATUS_LABEL[job.status]} · {job.customerName}
      </span>
    </p>
  );
}

function PoMoney({ po }: { po: PurchaseOrder }) {
  const cost = companyCost(po.cost, po.price, po.markup);
  if (po.price === cost && po.markup === 0) {
    return <p className="mt-2 text-sm font-medium tabular-nums text-ink">{money(po.price)}</p>;
  }
  return (
    <p className="mt-2 text-sm font-medium tabular-nums text-ink">
      Cost {money(cost)} · Billed {money(po.price)}
      {po.markup > 0 ? ` · ${po.markup}%` : ""}
    </p>
  );
}

function PoEditor({ po, onDone }: { po: PurchaseOrder; onDone: () => void }) {
  const savePurchaseOrder = useShop((state) => state.savePurchaseOrder);
  const role = useShop((state) => state.role);
  const editor = role === "owner" || role === "dispatcher";
  const [description, setDescription] = useState(po.description);
  const [moneyParts, setMoneyParts] = useState<MarkupValue>({
    cost: companyCost(po.cost, po.price, po.markup),
    markup: po.markup,
    price: po.price,
    complete: true,
  });
  const [techCost, setTechCost] = useState(String(companyCost(po.cost, po.price, po.markup)));
  const [status, setStatus] = useState<PoStatus>(po.status);
  const [jobId, setJobId] = useState(po.jobId ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const techNumber = Number(techCost);
  const techReady = techCost.trim() !== "" && Number.isFinite(techNumber) && techNumber >= 0;

  async function onSave() {
    if (!description.trim() || (editor ? !moneyParts.complete : !techReady)) {
      setError("Description and company cost are required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await savePurchaseOrder({
        ...po,
        description: description.trim(),
        price: editor ? moneyParts.price : po.markup > 0 || round2(po.price) !== round2(companyCost(po.cost, po.price, po.markup)) ? po.price : techNumber,
        cost: editor ? moneyParts.cost : techNumber,
        markup: editor ? moneyParts.markup : po.markup,
        status,
        jobId: jobId || null,
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 grid gap-3">
      <Field label="Description" required>
        <TextArea maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} required />
      </Field>
      {editor ? (
        <MarkupPrice initial={moneyParts} onChange={setMoneyParts} />
      ) : (
        <Field label="Company cost" required>
          <input
            value={techCost}
            onChange={(event) => setTechCost(decimalText(event.target.value))}
            inputMode="decimal"
            required
            className="min-h-11 w-full rounded-sm border border-line bg-required px-3 text-base text-ink"
          />
          <p className="text-sm text-muted">Billed {money(po.price)} stays with the office.</p>
        </Field>
      )}
      <Field label="Status">
        <div className="grid grid-cols-2 gap-2">
          {(["open", "closed"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={status === option}
              onClick={() => setStatus(option)}
              className={
                status === option
                  ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                  : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
              }
            >
              {option === "open" ? "Open" : "Closed"}
            </button>
          ))}
        </div>
      </Field>
      <WorkOrderPicker jobId={jobId} onChange={setJobId} />
      <PoLink jobId={jobId || null} />
      <p className="text-sm text-faint">Created {timeLabel(po.createdAt)}. The PO number does not change.</p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <DocLogList log={po.log} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={saving || !description.trim() || (editor ? !moneyParts.complete : !techReady)} onClick={() => void onSave()}>
          {saving ? "Saving" : "Save"}
        </Button>
      </div>
    </div>
  );
}
