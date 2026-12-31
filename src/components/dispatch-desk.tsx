import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { StateSelect } from "@/components/state-select";
import { CustomerSource, type CustomerPick, type TruckPick } from "@/components/customer-source";
import { useShop } from "@/lib/shop/store";
import { personInitials } from "@/lib/shop/prefix";
import { STATUS_LABEL, ORDER_TYPE_LABEL, type OrderType } from "@/lib/shop/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_DETAILS = {
  street: "",
  city: "",
  state: "",
  zip: "",
  contactPhone: "",
  truckMake: "",
  truckModel: "",
  truckSerial: "",
  truckSubId: "",
  truckMast: "",
  truckEngineMake: "",
  truckEngineSize: "",
};

type Errors = Partial<Record<"customerName" | "phone" | "email" | "description", string>>;

export function DispatchDesk() {
  const createJob = useShop((state) => state.createJob);
  const offline = useShop((state) => state.offline);
  const userName = useShop((state) => state.userName);
  const userEmail = useShop((state) => state.userEmail);
  const shortCode = useShop((state) => state.shortCode);
  const offlineCode = shortCode || personInitials(userName, userEmail);
  const [customerName, setCustomerName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"new" | "pending">("new");
  const [orderType, setOrderType] = useState<OrderType>("repair");
  const [assignedUserId, setAssignedUserId] = useState("");
  const members = useShop((state) => state.members);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const [customerMode, setCustomerMode] = useState<"new" | "existing">("existing");
  const [showCustomer, setShowCustomer] = useState(false);
  const [linkedTrucks, setLinkedTrucks] = useState<TruckPick[]>([]);
  const [linkedContacts, setLinkedContacts] = useState<{ name: string; phone: string }[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const navigate = useNavigate();

  function validate(): Errors {
    const next: Errors = {};
    if (!customerName.trim()) next.customerName = "Enter the approval personnel name.";
    if (phone.replace(/\D/g, "").length < 7) next.phone = "Enter the company phone number.";
    if (!EMAIL.test(email.trim())) next.email = "Enter the company email.";
    if (!description.trim()) next.description = "Enter what they called about.";
    if (!showCustomer && (next.customerName || next.phone || next.email)) {
      setShowCustomer(true);
      setCustomerMode("new");
    }
    return next;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    setSaveError("");
    try {
      const job = await createJob({
        customerName,
        company,
        phone,
        email,
        ...details,
        description,
        status,
        orderType,
        pmPlan: null,
        assignedUserId: role === "tech" ? userId : assignedUserId,
      });
      setErrors({});
      await navigate({ to: "/jobs/$jobId", params: { jobId: job.id }, search: { from: "create-wo" } });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save the job.");
    } finally {
      setSaving(false);
    }
  }

  function chooseCustomerMode(next: "new" | "existing") {
    setCustomerMode(next);
    setShowCustomer(next === "new");
    setLinkedTrucks([]);
    setLinkedContacts([]);
    if (next === "new") {
      setCustomerName("");
      setCompany("");
      setPhone("");
      setEmail("");
      setDetails(EMPTY_DETAILS);
    }
  }

  function applyCustomer(customer: CustomerPick) {
    setCompany(customer.name);
    setPhone(customer.phone);
    setEmail(customer.email);
    setCustomerName(customer.contactName);
    setDetails({
      ...EMPTY_DETAILS,
      street: customer.street,
      city: customer.city,
      state: customer.state,
      zip: customer.zip,
      contactPhone: customer.contactPhone,
    });
    setLinkedTrucks(customer.trucks);
    setLinkedContacts(customer.contacts);
    setShowCustomer(true);
    setErrors({});
  }

  function applyTruck(truck: TruckPick) {
    setDetails((current) => ({
      ...current,
      truckMake: truck.make,
      truckModel: truck.model,
      truckSerial: truck.serial,
      truckSubId: truck.subId,
      truckMast: truck.mast,
      truckEngineMake: truck.engineMake,
      truckEngineSize: truck.engineSize,
    }));
  }

  function applyContact(contact: { name: string; phone: string }) {
    setCustomerName(contact.name);
    setDetails((current) => ({ ...current, contactPhone: contact.phone }));
  }

  return (
    <div className="mt-5 grid gap-5">
      <form onSubmit={onSubmit} className="rounded-xl border border-line bg-surface p-4" noValidate>
        <h2 className="text-lg font-medium text-ink">New work order</h2>
        {offline ? (
          <p className="mt-1 text-sm text-muted">
            Offline numbers start with {offlineCode}, so two phones do not get the same work order.
          </p>
        ) : null}
        <p className="mt-1 text-sm text-muted">Date and time are stamped when you save.</p>
        <div className="mt-4 grid gap-3">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Work order type</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["repair", "pm"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={orderType === option}
                  onClick={() => setOrderType(option)}
                  className={
                    orderType === option
                      ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                      : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
                  }
                >
                  {ORDER_TYPE_LABEL[option]}
                </button>
              ))}
            </div>
          </fieldset>
          {role !== "tech" && members.length > 0 ? (
            <Field label="Link to">
              <select
                value={assignedUserId}
                onChange={(event) => setAssignedUserId(event.target.value)}
                className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
              >
                <option value="">Choose a person</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.name || member.shortCode}
                    {member.shortCode ? ` · ${member.shortCode}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <CustomerSource mode={customerMode} onMode={chooseCustomerMode} onSelect={applyCustomer} />
          {showCustomer ? (
            <>
          <h3 className="pt-2 text-sm font-medium text-ink">Company</h3>
          <Field label="Company name" hint="Optional. Used as the QuickBooks customer when filled in.">
            <TextInput
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              autoComplete="organization"
              placeholder="Company name"
            />
          </Field>
          <Field label="Company phone number" error={errors.phone} required>
            <TextInput
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              autoComplete="tel"
              inputMode="tel"
              placeholder="Company phone"
              required
            />
          </Field>
          <Field label="Company email" error={errors.email} hint="QuickBooks uses this when it emails the invoice." required>
            <TextInput
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder="Company email"
              required
            />
          </Field>
          <Field label="Company street address">
            <TextInput
              value={details.street}
              onChange={(event) => setDetails({ ...details, street: event.target.value })}
              autoComplete="street-address"
              placeholder="Street address"
            />
          </Field>
          <Field label="Company city">
            <TextInput
              value={details.city}
              onChange={(event) => setDetails({ ...details, city: event.target.value })}
              autoComplete="address-level2"
              placeholder="City"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Company state">
              <StateSelect value={details.state} onChange={(state) => setDetails({ ...details, state })} />
            </Field>
            <Field label="Company zipcode">
              <TextInput
                value={details.zip}
                onChange={(event) => setDetails({ ...details, zip: event.target.value })}
                autoComplete="postal-code"
                inputMode="numeric"
                placeholder="Zipcode"
              />
            </Field>
          </div>
          <h3 className="pt-2 text-sm font-medium text-ink">Personnel</h3>
          <Field label="Approval personnel name" error={errors.customerName} required>
            <TextInput
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              autoComplete="name"
              placeholder="Approval name"
              required
            />
          </Field>
          <Field label="Approval personnel phone number">
            <TextInput
              value={details.contactPhone}
              onChange={(event) => setDetails({ ...details, contactPhone: event.target.value })}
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
                  onClick={() => applyContact(contact)}
                >
                  {[contact.name, contact.phone].filter(Boolean).join(" · ")}
                </button>
              ))}
            </div>
          ) : null}
            </>
          ) : null}
          <h3 className="pt-2 text-sm font-medium text-ink">Truck</h3>
          {linkedTrucks.length > 0 ? (
            <Field label="Choose Existing Lift Truck">
              <select
                value={(() => {
                  const index = linkedTrucks.findIndex(
                    (truck) =>
                      truck.make === details.truckMake &&
                      truck.model === details.truckModel &&
                      truck.serial === details.truckSerial &&
                      truck.subId === details.truckSubId &&
                      truck.mast === details.truckMast &&
                      truck.engineMake === details.truckEngineMake &&
                      truck.engineSize === details.truckEngineSize,
                  );
                  return index < 0 ? "" : String(index);
                })()}
                onChange={(event) => {
                  if (event.target.value === "") return;
                  const truck = linkedTrucks[Number(event.target.value)];
                  if (truck) applyTruck(truck);
                }}
                className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
              >
                <option value="">Choose Existing Lift Truck</option>
                {linkedTrucks.map((truck, index) => (
                  <option key={`${truck.make}|${truck.model}|${truck.serial}|${index}`} value={index}>
                    {[truck.make, truck.model].filter(Boolean).join(" ") || "Lift truck"}
                    {truck.serial ? ` · ${truck.serial}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label="Truck make">
            <TextInput
              value={details.truckMake}
              onChange={(event) => setDetails({ ...details, truckMake: event.target.value })}
              placeholder="Make"
            />
          </Field>
          <Field label="Truck model">
            <TextInput
              value={details.truckModel}
              onChange={(event) => setDetails({ ...details, truckModel: event.target.value })}
              placeholder="Model"
            />
          </Field>
          <Field label="Truck serial #">
            <TextInput
              value={details.truckSerial}
              onChange={(event) => setDetails({ ...details, truckSerial: event.target.value })}
              placeholder="Serial number"
            />
          </Field>
          <Field label="Truck Sub ID #">
            <TextInput
              value={details.truckSubId}
              onChange={(event) => setDetails({ ...details, truckSubId: event.target.value })}
              placeholder="Sub ID"
            />
          </Field>
          <Field label="Truck Mast #">
            <TextInput
              value={details.truckMast}
              onChange={(event) => setDetails({ ...details, truckMast: event.target.value })}
              placeholder="Mast number"
            />
          </Field>
          <Field label="Truck Engine Make">
            <TextInput
              value={details.truckEngineMake}
              onChange={(event) => setDetails({ ...details, truckEngineMake: event.target.value })}
              placeholder="Engine make"
            />
          </Field>
          <Field label="Truck Engine Size">
            <TextInput
              value={details.truckEngineSize}
              onChange={(event) => setDetails({ ...details, truckEngineSize: event.target.value })}
              placeholder="Engine size"
            />
          </Field>
          <Field label="Job description" error={errors.description} required>
            <TextArea
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What they need done"
              required
            />
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Status</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["new", "pending"] as const).map((option) => (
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
                  {STATUS_LABEL[option]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-faint">
              If a part still has no price, the signature saves the invoice as Pending with those parts at $0. An administrator or dispatcher adds the prices and closes it.
            </p>
          </fieldset>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Saving" : "Create work order"}
          </Button>
          {saveError ? <p className="text-sm text-danger">{saveError}</p> : null}
        </div>
      </form>
    </div>
  );
}
