import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button, Field, NumberField, TextInput } from "@/components/ui";
import { StateSelect } from "@/components/state-select";
import { QbNoticeBanner } from "@/components/qb-notice";
import { unpricedPartCount } from "@/lib/shop/books";
import { companyCost, money, partsLabel, timeLabel } from "@/lib/shop/money";
import { DocLogList } from "@/components/doc-log";
import { MarkupPrice } from "@/components/markup-price";
import { filterPartsOrders } from "@/lib/shop/parts-search";
import { partsOrderQbHash, partsOrderQbNotice } from "@/lib/shop/qb-status";
import { useShop } from "@/lib/shop/store";
import {
  PARTS_STATUS_LABEL,
  PAYMENT_DETAIL_LABEL,
  PAYMENT_TYPE_LABEL,
  type PartsOrder,
  type PartsOrderLine,
  type PartsStatus,
  type PaymentDetail,
  type PaymentType,
} from "@/lib/shop/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Choice<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
  columns = 3,
}: {
  label: string;
  value: T;
  options: readonly T[];
  labels: Record<T, string>;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{label}</legend>
      <div className={columns === 2 ? "grid grid-cols-2 gap-2" : "grid grid-cols-3 gap-2"}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={
              value === option
                ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
            }
          >
            {labels[option]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function blankLine(): PartsOrderLine {
  return { id: crypto.randomUUID(), partNumber: "", description: "", qty: 1, price: 0, cost: 0, markup: 0, supplier: "" };
}

function withCost(line: PartsOrderLine): PartsOrderLine {
  return { ...line, cost: companyCost(line.cost ?? 0, line.price, line.markup ?? 0), markup: line.markup ?? 0 };
}

export function FindPartsOrder({ orderId = null }: { orderId?: string | null }) {
  const orders = useShop((state) => state.partsOrders);
  const role = useShop((state) => state.role);
  const editor = role === "owner" || role === "dispatcher";
  const savePartsOrder = useShop((state) => state.savePartsOrder);
  const markQuickBooksSent = useShop((state) => state.markQuickBooksSent);
  const [company, setCompany] = useState("");
  const [person, setPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [statusQuery, setStatusQuery] = useState<PartsStatus | "all">("not_ordered");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PartsOrder | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const matched = filterPartsOrders(orders, company, person, phone, "all");
  const shown = statusQuery === "all" ? matched : matched.filter((order) => order.status === statusQuery);
  const statusCount = (option: PartsStatus | "all") =>
    option === "all" ? matched.length : matched.filter((order) => order.status === option).length;
  const selected = selectedId ? orders.find((order) => order.id === selectedId) : undefined;

  useEffect(() => {
    if (!orderId) return;
    const order = orders.find((item) => item.id === orderId);
    if (!order) return;
    setSelectedId((current) => {
      if (current === order.id) return current;
      setDraft({ ...order, lines: order.lines.map(withCost) });
      setError("");
      setNotice("");
      return order.id;
    });
  }, [orderId, orders]);

  function openOrder(order: PartsOrder) {
    setDraft({ ...order, lines: order.lines.map(withCost) });
    setSelectedId(order.id);
    setError("");
    setNotice("");
  }

  function patch(next: Partial<PartsOrder>) {
    setDraft((current) => (current ? { ...current, ...next } : current));
  }

  function patchLine(id: string, next: Partial<PartsOrderLine>) {
    setDraft((current) =>
      current
        ? { ...current, lines: current.lines.map((line) => (line.id === id ? { ...line, ...next } : line)) }
        : current,
    );
  }

  async function onSave(): Promise<PartsOrder | null> {
    if (!draft) return null;
    if (!draft.companyName.trim()) {
      setError("Enter the company name.");
      return null;
    }
    if (draft.email.trim() && !EMAIL.test(draft.email.trim())) {
      setError("Enter a valid company email, or leave it blank.");
      return null;
    }
    const lines = draft.lines.filter((line) => line.description.trim() || line.partNumber.trim() || line.price > 0 || line.cost > 0);
    if (lines.length === 0 || lines.some((line) => !line.description.trim())) {
      setError("Enter a part description.");
      return null;
    }
    if (lines.some((line) => line.qty <= 0)) {
      setError("Enter a quantity.");
      return null;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await savePartsOrder({ ...draft, lines });
      setDraft(saved);
      setNotice("Saved.");
      return saved;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the parts order.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  if (selected && draft && draft.id === selected.id) {
    return (
      <div className="mt-5 grid gap-4">
        <button
          type="button"
          className="min-h-11 self-start text-sm font-medium text-ink"
          onClick={() => setSelectedId(null)}
        >
          Back to parts orders
        </button>
        <form
          className={`rounded-xl border p-4 ${unpricedPartCount(draft.lines) > 0 ? "needs-price border-[#c4a15a] bg-check" : "border-line bg-surface"}`}
          onSubmit={(event) => {
            event.preventDefault();
            void onSave();
          }}
        >
          <h2 className="text-lg font-medium text-ink">
            {partsLabel(draft.number)} · {draft.companyName}
          </h2>
          <p className="mt-1 text-sm text-muted">Finalized {timeLabel(draft.createdAt)}</p>
          <QbNoticeBanner
            notice={partsOrderQbNotice(draft)}
            sentAt={draft.qbSentAt}
            onConfirm={() => {
              void (async () => {
                const saved = await onSave();
                if (!saved) return;
                const hash = partsOrderQbHash(saved);
                await markQuickBooksSent([], [{ id: saved.id, hash }]);
                setDraft((current) =>
                  current && current.id === saved.id
                    ? { ...saved, qbSentAt: new Date().toISOString(), qbSentHash: hash }
                    : current,
                );
              })();
            }}
          />
          <div className="mt-4 grid gap-3">
            <h3 className="text-sm font-medium text-ink">Company</h3>
            <Field label="Company name" required>
              <TextInput value={draft.companyName} onChange={(event) => patch({ companyName: event.target.value })} required />
            </Field>
            <Field label="Company phone number">
              <TextInput
                value={draft.phone}
                inputMode="tel"
                onChange={(event) => patch({ phone: event.target.value })}
              />
            </Field>
            <Field label="Company email">
              <TextInput
                value={draft.email}
                inputMode="email"
                onChange={(event) => patch({ email: event.target.value })}
              />
            </Field>
            <Field label="Company street address">
              <TextInput value={draft.street} onChange={(event) => patch({ street: event.target.value })} />
            </Field>
            <Field label="Company city">
              <TextInput value={draft.city ?? ""} onChange={(event) => patch({ city: event.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Company state">
                <StateSelect value={draft.state} onChange={(state) => patch({ state })} />
              </Field>
              <Field label="Company zipcode">
                <TextInput
                  value={draft.zip}
                  inputMode="numeric"
                  onChange={(event) => patch({ zip: event.target.value })}
                />
              </Field>
            </div>
            <h3 className="pt-2 text-sm font-medium text-ink">Personnel</h3>
            <Field label="Approval personnel name">
              <TextInput value={draft.contactName} onChange={(event) => patch({ contactName: event.target.value })} />
            </Field>
            <Field label="Approval personnel phone number">
              <TextInput
                value={draft.contactPhone}
                inputMode="tel"
                onChange={(event) => patch({ contactPhone: event.target.value })}
              />
            </Field>
            <h3 className="pt-2 text-sm font-medium text-ink">Equipment</h3>
            <Field label="Truck make">
              <TextInput value={draft.truckMake} onChange={(event) => patch({ truckMake: event.target.value })} placeholder="Make" />
            </Field>
            <Field label="Truck model">
              <TextInput value={draft.truckModel} onChange={(event) => patch({ truckModel: event.target.value })} placeholder="Model" />
            </Field>
            <Field label="Truck serial #">
              <TextInput value={draft.truckSerial} onChange={(event) => patch({ truckSerial: event.target.value })} placeholder="Serial number" />
            </Field>
            <Field label="Truck Sub ID #">
              <TextInput value={draft.truckSubId} onChange={(event) => patch({ truckSubId: event.target.value })} placeholder="Sub ID" />
            </Field>
            <Field label="Truck Mast #">
              <TextInput value={draft.truckMast} onChange={(event) => patch({ truckMast: event.target.value })} placeholder="Mast number" />
            </Field>
            <Field label="Truck Engine Make">
              <TextInput value={draft.truckEngineMake} onChange={(event) => patch({ truckEngineMake: event.target.value })} placeholder="Engine make" />
            </Field>
            <Field label="Truck Engine Size">
              <TextInput value={draft.truckEngineSize} onChange={(event) => patch({ truckEngineSize: event.target.value })} placeholder="Engine size" />
            </Field>
            <div className="flex items-center justify-between gap-3 pt-2">
              <h3 className="text-sm font-medium text-ink">Parts</h3>
              <Button type="button" variant="secondary" onClick={() => patch({ lines: [...draft.lines, blankLine()] })}>
                Add part
              </Button>
            </div>
            {draft.lines.map((line) => {
              const blankPrice = line.price <= 0 && (line.description.trim() || line.partNumber.trim());
              return (
              <div key={line.id} className={`part-grid ${blankPrice ? "needs-price rounded-lg bg-check p-2" : ""}`}>
                <div className="part-supplier">
                  <Field label="Part supplier">
                    <TextInput
                      aria-label="Part supplier"
                      value={line.supplier ?? ""}
                      onChange={(event) => patchLine(line.id, { supplier: event.target.value })}
                      placeholder="Who this part comes from"
                    />
                  </Field>
                </div>
                <TextInput
                  aria-label="Part number"
                  placeholder="Part #"
                  value={line.partNumber}
                  onChange={(event) => patchLine(line.id, { partNumber: event.target.value })}
                />
                <TextInput
                  aria-label="Part description"
                  placeholder="Description"
                  required
                  value={line.description}
                  onChange={(event) => patchLine(line.id, { description: event.target.value })}
                />
                <div className="part-markup">
                  {editor ? (
                    <MarkupPrice
                      initial={{
                        cost: line.cost,
                        markup: line.markup,
                        price: line.price,
                        complete: true,
                      }}
                      onChange={(next) => patchLine(line.id, { cost: next.cost, markup: next.markup, price: next.price })}
                    />
                  ) : (
                    <Field label="Company cost">
                      <NumberField
                        label="Company cost"
                        value={line.cost}
                        onCommit={(cost) =>
                          patchLine(line.id, {
                            cost,
                            ...(line.markup > 0 ? {} : { price: cost, markup: 0 }),
                          })
                        }
                      />
                    </Field>
                  )}
                </div>
                <div className="part-nums">
                  <NumberField label="Quantity" required value={line.qty} max={10000} onCommit={(qty) => patchLine(line.id, { qty })} />
                  <p className="text-right text-sm font-medium tabular-nums">{money(line.qty * line.price)}</p>
                  <button
                    type="button"
                    aria-label="Remove part line"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center text-danger"
                    onClick={() =>
                      patch({
                        lines: draft.lines.length === 1 ? [blankLine()] : draft.lines.filter((item) => item.id !== line.id),
                      })
                    }
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
              );
            })}
            <Choice
              label="Payment type"
              value={draft.paymentType}
              options={["cash", "cc", "check"] as const}
              labels={PAYMENT_TYPE_LABEL}
              onChange={(paymentType: PaymentType) => patch({ paymentType })}
            />
            <Choice
              label="Payment details"
              value={draft.paymentDetail}
              options={["cod", "prepaid", "net30"] as const}
              labels={PAYMENT_DETAIL_LABEL}
              onChange={(paymentDetail: PaymentDetail) => patch({ paymentDetail })}
            />
            <Choice
              label="Status"
              value={draft.status}
              options={["ordered", "not_ordered", "in_store", "picked_up"] as const}
              labels={PARTS_STATUS_LABEL}
              onChange={(status: PartsStatus) => patch({ status })}
              columns={2}
            />
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Saving" : "Save edits"}
            </Button>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            {notice ? <p className="text-sm text-ink">{notice}</p> : null}
            <DocLogList log={draft.log} />
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-5 grid gap-4">
      <Field label="Company name">
        <TextInput value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Type a company name" />
      </Field>
      <Field label="Approval personnel name">
        <TextInput value={person} onChange={(event) => setPerson(event.target.value)} placeholder="Type a name" />
      </Field>
      <Field label="Phone number">
        <TextInput
          value={phone}
          inputMode="tel"
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Company or contact phone"
        />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Status</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["all", "ordered", "not_ordered", "in_store", "picked_up"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={statusQuery === option}
              onClick={() => setStatusQuery(option)}
              className={
                statusQuery === option
                  ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                  : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
              }
            >
              {option === "all" ? "All" : PARTS_STATUS_LABEL[option]} {statusCount(option)}
            </button>
          ))}
        </div>
      </fieldset>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">
          {orders.length === 0 ? "No parts orders yet." : "No parts orders match that search."}
        </p>
      ) : (
        <ul className="search-results">
          {shown.map((order) => {
            const needsPrice = unpricedPartCount(order.lines) > 0;
            return (
            <li key={order.id}>
              <button
                type="button"
                className={`min-h-16 w-full rounded-xl border px-4 py-3 text-left ${needsPrice ? "needs-price border-[#c4a15a] bg-check" : "border-line bg-surface"}`}
                onClick={() => openOrder(order)}
              >
                <p className="font-medium text-ink">
                  {partsLabel(order.number)} · {order.companyName}
                </p>
                <p className="text-sm text-muted">
                  {[order.contactName, PARTS_STATUS_LABEL[order.status]].filter(Boolean).join(" · ")}
                </p>
                <p className="text-sm text-muted">
                  {order.lines[0]?.description || "No parts"}
                  {order.lines[0]?.supplier?.trim() ? ` · ${order.lines[0].supplier.trim()}` : ""}
                  {order.lines.length > 1 ? ` · ${order.lines.length} parts` : ""}
                </p>
                {needsPrice ? <p className="mt-1 text-xs font-medium text-ink">Part with no price</p> : null}
                <QbNoticeBanner compact notice={partsOrderQbNotice(order)} sentAt={order.qbSentAt} />
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
