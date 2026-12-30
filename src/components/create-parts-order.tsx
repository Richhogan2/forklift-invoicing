import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button, Field, NumberField, TextInput } from "@/components/ui";
import { StateSelect } from "@/components/state-select";
import { CustomerSource, type CustomerPick, type TruckPick } from "@/components/customer-source";
import { money, partsLabel, timeLabel } from "@/lib/shop/money";
import { MarkupPrice } from "@/components/markup-price";
import { useShop } from "@/lib/shop/store";
import {
  PAYMENT_DETAIL_LABEL,
  PAYMENT_TYPE_LABEL,
  PARTS_STATUS_LABEL,
  type PaymentDetail,
  type PaymentType,
  type PartsStatus,
} from "@/lib/shop/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY = {
  companyName: "",
  phone: "",
  email: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  contactName: "",
  contactPhone: "",
  truckMake: "",
  truckModel: "",
  truckSerial: "",
  truckSubId: "",
  truckMast: "",
  truckEngineMake: "",
  truckEngineSize: "",
};

type DraftLine = { id: string; partNumber: string; description: string; qty: number; price: number; cost: number; markup: number; supplier: string };

function blankLine(): DraftLine {
  return { id: crypto.randomUUID(), partNumber: "", description: "", qty: 1, price: 0, cost: 0, markup: 0, supplier: "" };
}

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

export function CreatePartsOrder() {
  const createPartsOrder = useShop((state) => state.createPartsOrder);
  const orders = useShop((state) => state.partsOrders);
  const role = useShop((state) => state.role);
  const editor = role === "owner" || role === "dispatcher";
  const [form, setForm] = useState(EMPTY);
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine()]);
  const [paymentType, setPaymentType] = useState<PaymentType>("cash");
  const [paymentDetail, setPaymentDetail] = useState<PaymentDetail>("cod");
  const [status, setStatus] = useState<PartsStatus>("not_ordered");
  const [customerMode, setCustomerMode] = useState<"new" | "existing">("existing");
  const [showCustomer, setShowCustomer] = useState(false);
  const [linkedContacts, setLinkedContacts] = useState<{ name: string; phone: string }[]>([]);
  const [linkedTrucks, setLinkedTrucks] = useState<TruckPick[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ number: number; createdAt: string } | null>(null);
  const [saving, setSaving] = useState(false);

  function chooseCustomerMode(next: "new" | "existing") {
    setCustomerMode(next);
    setShowCustomer(next === "new");
    setLinkedContacts([]);
    setLinkedTrucks([]);
    if (next === "new") setForm(EMPTY);
  }

  function applyCustomer(customer: CustomerPick) {
    setForm({
      companyName: customer.name,
      phone: customer.phone,
      email: customer.email,
      street: customer.street,
      city: customer.city,
      state: customer.state,
      zip: customer.zip,
      contactName: customer.contactName,
      contactPhone: customer.contactPhone,
      truckMake: "",
      truckModel: "",
      truckSerial: "",
      truckSubId: "",
      truckMast: "",
      truckEngineMake: "",
      truckEngineSize: "",
    });
    setLinkedContacts(customer.contacts);
    setLinkedTrucks(customer.trucks);
    setShowCustomer(true);
    setError("");
  }

  function setField(key: keyof typeof EMPTY, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!showCustomer) {
      setError("Choose a customer, or tap New.");
      return;
    }
    if (!form.companyName.trim()) {
      setError("Enter the company name.");
      return;
    }
    if (form.email.trim() && !EMAIL.test(form.email.trim())) {
      setError("Enter a valid company email, or leave it blank.");
      return;
    }
    const kept = lines.filter((line) => line.description.trim() || line.partNumber.trim() || line.price > 0 || line.cost > 0);
    if (kept.length === 0) {
      setError("Add a part.");
      return;
    }
    if (kept.some((line) => !line.description.trim())) {
      setError("Enter a part description.");
      return;
    }
    if (kept.some((line) => line.qty <= 0)) {
      setError("Enter a quantity.");
      return;
    }
    if (kept.some((line) => line.price < 0)) {
      setError("Enter the part price.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const order = await createPartsOrder({
        companyName: form.companyName,
        phone: form.phone,
        email: form.email,
        street: form.street,
        city: form.city,
        state: form.state,
        zip: form.zip,
        contactName: form.contactName,
        contactPhone: form.contactPhone,
        truckMake: form.truckMake,
        truckModel: form.truckModel,
        truckSerial: form.truckSerial,
        truckSubId: form.truckSubId,
        truckMast: form.truckMast,
        truckEngineMake: form.truckEngineMake,
        truckEngineSize: form.truckEngineSize,
        lines: kept,
        paymentType,
        paymentDetail,
        status,
      });
      setSaved({ number: order.number, createdAt: order.createdAt });
      setForm(EMPTY);
      setLines([blankLine()]);
      setPaymentType("cash");
      setPaymentDetail("cod");
      setStatus("not_ordered");
      setCustomerMode("existing");
      setShowCustomer(false);
      setLinkedContacts([]);
      setLinkedTrucks([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize the parts order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-5 grid gap-4">
      <form onSubmit={onSubmit} className="rounded-xl border border-line bg-surface p-4" noValidate>
        <h2 className="text-lg font-medium text-ink">New parts order</h2>
        <p className="mt-1 text-sm text-muted">Date and time are stamped when you finalize the order.</p>
        <div className="mt-4 grid gap-3">
          <CustomerSource mode={customerMode} onMode={chooseCustomerMode} onSelect={applyCustomer} />
          {showCustomer ? (
            <>
          <h3 className="pt-1 text-sm font-medium text-ink">Company</h3>
          <Field label="Company name" required>
            <TextInput
              value={form.companyName}
              onChange={(event) => setField("companyName", event.target.value)}
              autoComplete="organization"
              placeholder="Company name"
              required
            />
          </Field>
          <Field label="Company phone number">
            <TextInput
              value={form.phone}
              onChange={(event) => setField("phone", event.target.value)}
              autoComplete="tel"
              inputMode="tel"
              placeholder="Company phone"
            />
          </Field>
          <Field label="Company email">
            <TextInput
              value={form.email}
              onChange={(event) => setField("email", event.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder="Company email"
            />
          </Field>
          <Field label="Company street address">
            <TextInput
              value={form.street}
              onChange={(event) => setField("street", event.target.value)}
              autoComplete="street-address"
              placeholder="Street address"
            />
          </Field>
          <Field label="Company city">
            <TextInput
              value={form.city}
              onChange={(event) => setField("city", event.target.value)}
              autoComplete="address-level2"
              placeholder="City"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Company state">
              <StateSelect value={form.state} onChange={(state) => setField("state", state)} />
            </Field>
            <Field label="Company zipcode">
              <TextInput
                value={form.zip}
                onChange={(event) => setField("zip", event.target.value)}
                autoComplete="postal-code"
                inputMode="numeric"
                placeholder="Zipcode"
              />
            </Field>
          </div>
          <h3 className="pt-2 text-sm font-medium text-ink">Personnel</h3>
          <Field label="Approval personnel name">
            <TextInput
              value={form.contactName}
              onChange={(event) => setField("contactName", event.target.value)}
              autoComplete="name"
              placeholder="Approval name"
            />
          </Field>
          <Field label="Approval personnel phone number">
            <TextInput
              value={form.contactPhone}
              onChange={(event) => setField("contactPhone", event.target.value)}
              autoComplete="tel"
              inputMode="tel"
              placeholder="Approval phone"
            />
          </Field>
          {linkedContacts.length > 1 ? (
            <div className="grid gap-2">
              <p className="text-sm font-medium text-ink">Contacts for this customer</p>
              {linkedContacts.map((contact) => (
                <button
                  key={`${contact.name}|${contact.phone}`}
                  type="button"
                  className="min-h-11 rounded-sm border border-line bg-surface px-3 text-left text-sm text-ink"
                  onClick={() => setForm((current) => ({ ...current, contactName: contact.name, contactPhone: contact.phone }))}
                >
                  {[contact.name, contact.phone].filter(Boolean).join(" · ")}
                </button>
              ))}
            </div>
          ) : null}
          <h3 className="pt-2 text-sm font-medium text-ink">Equipment</h3>
          {linkedTrucks.length > 0 ? (
            <div className="grid gap-2">
              <p className="text-sm text-muted">
                Tap a saved truck, or type a different one below. The new truck stays on this company.
              </p>
              {linkedTrucks.map((truck) => (
                <button
                  key={`${truck.make}|${truck.model}|${truck.serial}`}
                  type="button"
                  className="min-h-11 rounded-sm border border-line bg-surface px-3 text-left text-sm text-ink"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      truckMake: truck.make,
                      truckModel: truck.model,
                      truckSerial: truck.serial,
                      truckSubId: truck.subId,
                      truckMast: truck.mast,
                      truckEngineMake: truck.engineMake,
                      truckEngineSize: truck.engineSize,
                    }))
                  }
                >
                  {[truck.make, truck.model].filter(Boolean).join(" ") || "Equipment"}
                  {truck.serial ? ` · ${truck.serial}` : ""}
                </button>
              ))}
            </div>
          ) : null}
          <Field label="Truck make">
            <TextInput value={form.truckMake} onChange={(event) => setField("truckMake", event.target.value)} placeholder="Make" />
          </Field>
          <Field label="Truck model">
            <TextInput value={form.truckModel} onChange={(event) => setField("truckModel", event.target.value)} placeholder="Model" />
          </Field>
          <Field label="Truck serial #">
            <TextInput value={form.truckSerial} onChange={(event) => setField("truckSerial", event.target.value)} placeholder="Serial number" />
          </Field>
          <Field label="Truck Sub ID #">
            <TextInput value={form.truckSubId} onChange={(event) => setField("truckSubId", event.target.value)} placeholder="Sub ID" />
          </Field>
          <Field label="Truck Mast #">
            <TextInput value={form.truckMast} onChange={(event) => setField("truckMast", event.target.value)} placeholder="Mast number" />
          </Field>
          <Field label="Truck Engine Make">
            <TextInput value={form.truckEngineMake} onChange={(event) => setField("truckEngineMake", event.target.value)} placeholder="Engine make" />
          </Field>
          <Field label="Truck Engine Size">
            <TextInput value={form.truckEngineSize} onChange={(event) => setField("truckEngineSize", event.target.value)} placeholder="Engine size" />
          </Field>
            </>
          ) : null}
          <div className="flex items-center justify-between gap-3 pt-2">
            <h3 className="text-sm font-medium text-ink">Parts</h3>
            <Button type="button" variant="secondary" onClick={() => setLines((current) => [...current, blankLine()])}>
              Add part
            </Button>
          </div>
          {lines.map((line) => (
            <div key={line.id} className="part-grid">
              <div className="part-supplier">
                <Field label="Part supplier">
                  <TextInput
                    aria-label="Part supplier"
                    value={line.supplier}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((item) => (item.id === line.id ? { ...item, supplier: event.target.value } : item)),
                      )
                    }
                    placeholder="Who this part comes from"
                  />
                </Field>
              </div>
              <TextInput
                aria-label="Part number"
                placeholder="Part #"
                value={line.partNumber}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((item) => (item.id === line.id ? { ...item, partNumber: event.target.value } : item)),
                  )
                }
              />
              <TextInput
                aria-label="Part description"
                placeholder="Description"
                required
                value={line.description}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((item) => (item.id === line.id ? { ...item, description: event.target.value } : item)),
                  )
                }
              />
              <div className="part-markup">
                {editor ? (
                  <MarkupPrice
                    initial={{ cost: line.cost, markup: line.markup, price: line.price, complete: line.cost > 0 || line.price > 0 }}
                    onChange={(next) =>
                      setLines((current) =>
                        current.map((item) =>
                          item.id === line.id ? { ...item, cost: next.cost, markup: next.markup, price: next.price } : item,
                        ),
                      )
                    }
                  />
                ) : (
                  <Field label="Company cost">
                    <NumberField
                      label="Company cost"
                      value={line.cost}
                      onCommit={(cost) =>
                        setLines((current) => current.map((item) => (item.id === line.id ? { ...item, cost, markup: 0, price: cost } : item)))
                      }
                    />
                  </Field>
                )}
              </div>
              <div className="part-nums">
                <NumberField
                  label="Quantity"
                  required
                  value={line.qty}
                  max={10000}
                  onCommit={(qty) =>
                    setLines((current) => current.map((item) => (item.id === line.id ? { ...item, qty } : item)))
                  }
                />
                <p className="text-right text-sm font-medium tabular-nums">{money(line.qty * line.price)}</p>
                <button
                  type="button"
                  aria-label="Remove part line"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center text-danger"
                  onClick={() =>
                    setLines((current) => (current.length === 1 ? [blankLine()] : current.filter((item) => item.id !== line.id)))
                  }
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          ))}
          <Choice
            label="Payment type"
            value={paymentType}
            options={["cash", "cc", "check"] as const}
            labels={PAYMENT_TYPE_LABEL}
            onChange={setPaymentType}
          />
          <Choice
            label="Payment details"
            value={paymentDetail}
            options={["cod", "prepaid", "net30"] as const}
            labels={PAYMENT_DETAIL_LABEL}
            onChange={setPaymentDetail}
          />
          <Choice
            label="Status"
            value={status}
            options={["ordered", "not_ordered", "in_store", "picked_up"] as const}
            labels={PARTS_STATUS_LABEL}
            onChange={setStatus}
            columns={2}
          />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Finalizing" : "Finalize parts order"}
          </Button>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {saved ? (
            <p role="status" className="text-sm text-ink">
              {partsLabel(saved.number)} finalized {timeLabel(saved.createdAt)}.
            </p>
          ) : null}
        </div>
      </form>
      {orders.length > 0 ? (
        <ul className="grid gap-2">
          {orders.map((order) => (
            <li key={order.id} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
              <p className="font-medium text-ink">
                {partsLabel(order.number)} · {order.companyName}
              </p>
              <p className="text-muted">
                {order.lines
                  .map(
                    (line) =>
                      `${line.description}${line.partNumber.trim() ? ` (${line.partNumber})` : ""}${line.supplier.trim() ? ` · ${line.supplier.trim()}` : ""} × ${line.qty} · ${money(line.qty * line.price)}`,
                  )
                  .join("; ")}
              </p>
              <p className="text-muted">
                {PAYMENT_TYPE_LABEL[order.paymentType]} · {PAYMENT_DETAIL_LABEL[order.paymentDetail]} ·{" "}
                {PARTS_STATUS_LABEL[order.status] ?? "Not ordered"} · {timeLabel(order.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
