import { useState, type FormEvent } from "react";
import { Button, Field, TextInput } from "@/components/ui";
import { StateSelect } from "@/components/state-select";
import { useShop } from "@/lib/shop/store";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY = {
  name: "",
  phone: "",
  email: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  contactName: "",
  contactPhone: "",
};

export function CreateCompany() {
  const createCompany = useShop((state) => state.createCompany);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  function setField(key: keyof typeof EMPTY, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Enter the company name.");
      return;
    }
    if (form.email.trim() && !EMAIL.test(form.email.trim())) {
      setError("Enter a valid company email, or leave it blank.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await createCompany({
        name: form.name,
        phone: form.phone,
        email: form.email,
        street: form.street,
        city: form.city,
        state: form.state,
        zip: form.zip,
        contactName: form.contactName,
        contactPhone: form.contactPhone,
      });
      setNotice(`${saved.name} saved. Open it from Find Company.`);
      setForm(EMPTY);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the company.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 rounded-xl border border-line bg-surface p-4" noValidate>
      <h2 className="text-lg font-medium text-ink">New company</h2>
      <p className="mt-1 text-sm text-muted">Saved companies show up in Find Company, with or without invoices.</p>
      <div className="mt-4 grid gap-3">
        <Field label="Company name" error={error && !form.name.trim() ? error : undefined} required>
          <TextInput
            value={form.name}
            onChange={(event) => setField("name", event.target.value)}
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
        <Button type="submit" className="w-full" disabled={saving}>
          {saving ? "Saving" : "Save company"}
        </Button>
        {error && form.name.trim() ? <p className="text-sm text-danger">{error}</p> : null}
        {notice ? <p className="text-sm text-ink">{notice}</p> : null}
      </div>
    </form>
  );
}
