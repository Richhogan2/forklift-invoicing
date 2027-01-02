import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Printer, X } from "lucide-react";
import { ShopHeader } from "@/components/shop-header";
import { SignaturePad } from "@/components/signature-pad";
import { SyncStatus } from "@/components/sync-status";
import { Button, Field, NumberField, TextArea, TextInput } from "@/components/ui";
import { StateSelect } from "@/components/state-select";
import { QbNoticeBanner } from "@/components/qb-notice";
import { unpricedPartCount } from "@/lib/shop/books";
import { techCanSeeJob } from "@/lib/shop/assign";
import { invoicePlainText } from "@/lib/shop/export";
import { invoiceLabel, jobPmAmount, laborAmount, money, partAmount, partWithTax, timeLabel, totals } from "@/lib/shop/money";
import { lineCode } from "@/lib/shop/prefix";
import { voidConfirmText, workOrderQbHash, workOrderQbNotice } from "@/lib/shop/qb-status";
import { useShop } from "@/lib/shop/store";
import { HOME_TABS, ORDER_TYPE_LABEL, STATUS_LABEL, PM_CHECK_OPTIONS, PM_LISTS, PM_PLANS, type HomeTab, type PmCheck, type PmCheckStatus, type PmPlan } from "@/lib/shop/types";

export function JobView({ jobId, from }: { jobId: string; from: HomeTab }) {
  const navigate = useNavigate();
  const job = useShop((state) => state.jobs.find((item) => item.id === jobId));
  const settings = useShop((state) => state.settings);
  const updateJob = useShop((state) => state.updateJob);
  const setIntakeStatus = useShop((state) => state.setIntakeStatus);
  const startJob = useShop((state) => state.startJob);
  const addLabor = useShop((state) => state.addLabor);
  const addPart = useShop((state) => state.addPart);
  const updateLabor = useShop((state) => state.updateLabor);
  const updatePart = useShop((state) => state.updatePart);
  const removeLabor = useShop((state) => state.removeLabor);
  const removePart = useShop((state) => state.removePart);
  const completeJob = useShop((state) => state.completeJob);
  const closeJob = useShop((state) => state.closeJob);
  const reopenJob = useShop((state) => state.reopenJob);
  const assignJob = useShop((state) => state.assignJob);
  const deleteJob = useShop((state) => state.deleteJob);
  const voidJob = useShop((state) => state.voidJob);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const members = useShop((state) => state.members);
  const markQuickBooksSent = useShop((state) => state.markQuickBooksSent);
  const [editing, setEditing] = useState(false);
  const [customerView, setCustomerView] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [signerName, setSignerName] = useState("");
  const [signError, setSignError] = useState("");
  const [linkError, setLinkError] = useState("");
  const [linking, setLinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const back = HOME_TABS.find((tab) => tab.id === from)?.label ?? "Home";
  const goHome = from === "create-wo";
  const backTo = { tab: goHome ? null : from, order: null, list: null };

  useEffect(() => {
    setEditing(false);
    setCustomerView(false);
    setSignature(null);
    setSignerName("");
    setSignError("");
  }, [jobId]);

  if (!job) {
    return (
      <>
        <ShopHeader
          title="Work order"
          onBack={() => {
            void navigate({ to: "/", search: backTo });
          }}
          backLabel={goHome ? "Home" : back}
        />
        <p className="text-sm text-muted">That work order is not on this shop.</p>
      </>
    );
  }

  if (!techCanSeeJob(job, userId, role)) {
    return (
      <>
        <ShopHeader
          title="Work order"
          onBack={() => {
            void navigate({ to: "/", search: backTo });
          }}
          backLabel={goHome ? "Home" : back}
        />
        <p className="text-sm text-muted">That invoice is not linked to you.</p>
      </>
    );
  }

  const locked = job.status === "completed" || job.status === "void";
  const summary = locked || customerView;
  const started = !!job.startedAt;
  const taxRate = locked ? job.taxPercent : settings.taxPercent;
  const bill = totals({ ...job, taxPercent: taxRate });
  const needsPrice = unpricedPartCount(job.parts) > 0;
  const editor = role === "owner" || role === "dispatcher";
  const shop = settings.shopName.trim();

  const current = job;
  async function commitEdits() {
    await useShop.getState().flushEdits();
  }

  async function sign() {
    if (!signature) {
      setSignError("Sign in the box.");
      return;
    }
    if (!signerName.trim()) {
      setSignError("Type the name of the person signing.");
      return;
    }
    setSignError("");
    await commitEdits();
    const saved = await completeJob(current.id, signature, signerName);
    if (!saved) setSignError("Could not save the signature.");
    else void navigate({ to: "/", search: { tab: null, order: null, list: null } });
  }

  async function saveForLater() {
    if (saving) return;
    setSaving(true);
    try {
      if (!started) setIntakeStatus(current.id, "pending");
      await commitEdits();
      void navigate({ to: "/", search: { tab: null, order: null, list: null } });
    } catch (error) {
      useShop.setState({ error: error instanceof Error ? error.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  }

  async function linkPerson(personId: string) {
    setLinking(true);
    setLinkError("");
    try {
      await commitEdits();
      await assignJob(current.id, personId);
      void navigate({ to: "/", search: { tab: null, order: null, list: null } });
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Could not link that person.");
      setLinking(false);
    }
  }

  return (
    <div>
      <ShopHeader
        eyebrow={shop || "Service Desk"}
        title={invoiceLabel(job.number, job.creatorInitials)}
        onBack={() => {
          if (customerView) {
            setCustomerView(false);
            return;
          }
          void navigate({ to: "/", search: backTo });
        }}
        backLabel={customerView ? "Invoice" : goHome ? "Home" : back}
        trailing={
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium text-accent-fg">{STATUS_LABEL[job.status]}</span>
            <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent-fg" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        }
      />

      <article className={`print-sheet min-w-0 rounded-xl border p-4 ${needsPrice && !customerView ? "needs-price border-[#c4a15a] bg-check" : "border-line bg-surface"}`}>
        <p className="font-mono text-xs font-medium text-muted">{invoiceLabel(job.number, job.creatorInitials)}</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink">{shop || "Service invoice"}</h1>
        {job.assignedName ? <p className="mt-1 text-sm text-muted">Linked to {job.assignedName}</p> : null}
        {settings.shopPhone.trim() || settings.shopEmail.trim() ? (
          <p className="text-sm text-muted">{[settings.shopPhone.trim(), settings.shopEmail.trim()].filter(Boolean).join(" · ")}</p>
        ) : null}
        <p className="mt-3 text-sm text-muted">
          {ORDER_TYPE_LABEL[job.orderType === "pm" ? "pm" : "repair"]} · Taken {timeLabel(job.createdAt)}
        </p>
        {job.completedAt ? <p className="text-sm text-muted">Closed {timeLabel(job.completedAt)}</p> : null}
        {customerView ? null : <SyncStatus jobId={job.id} />}
        {needsPrice && !customerView ? <p className="no-print mt-2 text-sm font-medium text-ink">A part on this order has no price.</p> : null}
        {customerView ? null : (
          <QbNoticeBanner
            notice={workOrderQbNotice(job)}
            sentAt={job.qbSentAt}
            onConfirm={() => {
              void markQuickBooksSent([{ id: job.id, hash: workOrderQbHash(job) }], []);
            }}
          />
        )}

        <section className="mt-5 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Work order</h2>
            {!summary ? (
              <button type="button" className="no-print min-h-11 px-2 text-sm font-medium text-ink" onClick={() => setEditing((open) => !open)}>
                {editing ? "Done" : "Edit"}
              </button>
            ) : null}
          </div>
          {editing && !summary ? (
            <div className="mt-3 grid gap-3">
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-ink">Work order type</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["repair", "pm"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={(job.orderType === "pm" ? "pm" : "repair") === option}
                      onClick={() => updateJob(job.id, { orderType: option, pmPlan: option === "pm" ? job.pmPlan : null })}
                      className={
                        (job.orderType === "pm" ? "pm" : "repair") === option
                          ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                          : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
                      }
                    >
                      {ORDER_TYPE_LABEL[option]}
                    </button>
                  ))}
                </div>
              </fieldset>
              {!started ? (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-ink">Desk status</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(["new", "pending"] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={job.status === option}
                        onClick={() => setIntakeStatus(job.id, option)}
                        className={
                          job.status === option
                            ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                            : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
                        }
                      >
                        {option === "new" ? "New Job" : "Pending"}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <Field label="Company name">
                <TextInput value={job.company} onChange={(event) => updateJob(job.id, { company: event.target.value })} />
              </Field>
              <Field label="Company phone number">
                <TextInput value={job.phone} inputMode="tel" onChange={(event) => updateJob(job.id, { phone: event.target.value })} />
              </Field>
              <Field label="Company email">
                <TextInput value={job.email} inputMode="email" onChange={(event) => updateJob(job.id, { email: event.target.value })} />
              </Field>
              <Field label="Company street address">
                <TextInput value={job.street} onChange={(event) => updateJob(job.id, { street: event.target.value })} />
              </Field>
              <Field label="Company city">
                <TextInput value={job.city ?? ""} onChange={(event) => updateJob(job.id, { city: event.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Company state">
                  <StateSelect value={job.state} onChange={(state) => updateJob(job.id, { state })} />
                </Field>
                <Field label="Company zipcode">
                  <TextInput value={job.zip} inputMode="numeric" onChange={(event) => updateJob(job.id, { zip: event.target.value })} />
                </Field>
              </div>
              <Field label="Approval personnel name">
                <TextInput value={job.customerName} onChange={(event) => updateJob(job.id, { customerName: event.target.value })} />
              </Field>
              <Field label="Approval personnel phone number">
                <TextInput value={job.contactPhone} inputMode="tel" onChange={(event) => updateJob(job.id, { contactPhone: event.target.value })} />
              </Field>
              <Field label="Truck make">
                <TextInput value={job.truckMake} onChange={(event) => updateJob(job.id, { truckMake: event.target.value })} />
              </Field>
              <Field label="Truck model">
                <TextInput value={job.truckModel} onChange={(event) => updateJob(job.id, { truckModel: event.target.value })} />
              </Field>
              <Field label="Truck serial #">
                <TextInput value={job.truckSerial} onChange={(event) => updateJob(job.id, { truckSerial: event.target.value })} />
              </Field>
              <Field label="Truck Sub ID #">
                <TextInput value={job.truckSubId} onChange={(event) => updateJob(job.id, { truckSubId: event.target.value })} />
              </Field>
              <Field label="Truck Mast #">
                <TextInput value={job.truckMast} onChange={(event) => updateJob(job.id, { truckMast: event.target.value })} />
              </Field>
              <Field label="Truck Engine Make">
                <TextInput value={job.truckEngineMake} onChange={(event) => updateJob(job.id, { truckEngineMake: event.target.value })} />
              </Field>
              <Field label="Truck Engine Size">
                <TextInput value={job.truckEngineSize} onChange={(event) => updateJob(job.id, { truckEngineSize: event.target.value })} />
              </Field>
              <Field label="Job description">
                <TextArea maxLength={2000} value={job.description} onChange={(event) => updateJob(job.id, { description: event.target.value })} />
              </Field>
            </div>
          ) : (
            <div className="mt-2 text-sm">
              {job.orderType === "pm" && job.pmPlan ? (
                <p className="font-medium text-ink">
                  {PM_PLANS.find((plan) => plan.id === job.pmPlan)?.label}
                  {customerView ? "" : ` · ${money(jobPmAmount(job))}`}
                </p>
              ) : null}
              {job.company.trim() ? <p className="text-base font-medium text-ink">{job.company}</p> : null}
              <p className="text-muted">{job.phone}</p>
              <p className="text-muted">{job.email}</p>
              {[job.street, job.city, job.state, job.zip].some((part) => (part ?? "").trim()) ? (
                <p className="text-muted">{[job.street, job.city, job.state, job.zip].filter((part) => (part ?? "").trim()).join(", ")}</p>
              ) : null}
              <p className="mt-3 text-base font-medium text-ink">{job.customerName}</p>
              {job.contactPhone.trim() ? <p className="text-muted">{job.contactPhone}</p> : null}
              {[job.truckMake, job.truckModel, job.truckSerial, job.truckSubId, job.truckMast, job.truckEngineMake, job.truckEngineSize].some((part) => part.trim()) ? (
                <p className="mt-3 text-muted">
                  {[
                    [job.truckMake, job.truckModel].filter((part) => part.trim()).join(" "),
                    job.truckSerial.trim() ? `SN ${job.truckSerial.trim()}` : "",
                    job.truckSubId.trim() ? `Sub ${job.truckSubId.trim()}` : "",
                    job.truckMast.trim() ? `Mast ${job.truckMast.trim()}` : "",
                    [job.truckEngineMake, job.truckEngineSize].filter((part) => part.trim()).join(" "),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              <p className="mt-3 whitespace-pre-wrap wrap-anywhere text-ink">{job.description}</p>
            </div>
          )}
        </section>

        {started && job.orderType === "pm" ? (
          <section className="mt-5 border-t border-line pt-4">
            <h2 className="text-lg font-medium">Lift truck</h2>
            {summary ? (
              <p className="mt-2 text-sm text-ink">
                {job.pmPlan
                  ? customerView
                    ? PM_PLANS.find((plan) => plan.id === job.pmPlan)?.label
                    : `${PM_PLANS.find((plan) => plan.id === job.pmPlan)?.label} · ${money(jobPmAmount(job))}`
                  : customerView
                    ? "Planned maintenance"
                    : "No PM price set"}
              </p>
            ) : (
              <label className="mt-3 block">
                <span className="mb-1 block text-sm font-medium text-ink">Type and price</span>
                <select
                  value={job.pmPlan ?? ""}
                  onChange={(event) => updateJob(job.id, { pmPlan: (event.target.value || null) as PmPlan | null })}
                  className={`min-h-11 w-full rounded-sm border border-line px-3 text-base text-ink ${job.pmPlan ? "bg-surface" : "bg-required"}`}
                >
                  <option value="">Choose</option>
                  {PM_PLANS.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.label} ${plan.price}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
        ) : null}

        {started ? (
          <section className="mt-5 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">Labor</h2>
              {!summary ? (
                <button type="button" className="no-print min-h-11 text-sm font-medium text-ink" onClick={() => addLabor(job.id)}>
                  Add labor
                </button>
              ) : null}
            </div>
            {job.labor.length === 0 ? <p className="mt-2 text-sm text-muted">No labor yet.</p> : null}
            <div className="mt-2 grid gap-4">
              {job.labor.map((line) => {
                const lineDay = (line.addedAt || job.startedAt || job.createdAt || "").slice(0, 10);
                const today = new Date().toISOString().slice(0, 10);
                const locked = role !== "owner" && lineDay !== "" && lineDay < today;
                return (
                <div key={line.id} className="grid min-w-0 gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
                  {summary || locked ? (
                    <div className="grid min-w-0 gap-1 text-sm text-ink">
                      <p className="whitespace-pre-wrap wrap-anywhere">{line.description.trim() || "Labor"}</p>
                      {line.status ? <p className="text-xs text-muted">{({ return: "Need to Return", parts: "Parts on order", approval: "Waiting on approval", completed: "Completed" } as const)[line.status]}</p> : null}
                      {customerView ? null : (
                        <p className="flex items-baseline justify-between gap-2">
                          <span>
                            {line.hours} hr × {money(line.rate)} — {money(laborAmount(line))}
                          </span>
                          <AddedBy code={line.addedBy} />
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <TextArea
                        aria-label="What was done this visit"
                        placeholder="What was done this visit"
                        value={line.description}
                        onChange={(event) => updateLabor(job.id, line.id, { description: event.target.value })}
                      />
                      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                        <NumberField label="Hours" value={line.hours} max={1000} onCommit={(hours) => updateLabor(job.id, line.id, { hours })} />
                        {editor ? <NumberField label="Rate" value={line.rate} onCommit={(rate) => updateLabor(job.id, line.id, { rate })} /> : <p className="pb-3 text-sm text-muted">Rate {money(line.rate)}</p>}
                        <div className="flex items-center gap-2">
                          <AddedBy code={line.addedBy} />
                          <button type="button" className="no-print inline-flex min-h-11 items-center text-muted" aria-label="Remove labor" onClick={() => removeLabor(job.id, line.id)}>
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={!!line.warranty}
                          className={`min-h-11 rounded-sm border px-3 text-sm font-medium ${line.warranty ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface text-ink"}`}
                          onClick={() => updateLabor(job.id, line.id, { warranty: !line.warranty })}
                        >
                          Warranty / Free
                        </button>
                        <button
                          type="button"
                          aria-pressed={!!line.afterHours}
                          className={`min-h-11 rounded-sm border px-3 text-sm font-medium ${line.afterHours ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface text-ink"}`}
                          onClick={() => {
                            const next = !line.afterHours;
                            const rate = next ? (settings.afterHoursRate ?? 200) : settings.laborRate;
                            updateLabor(job.id, line.id, { afterHours: next, rate });
                          }}
                        >
                          After hours
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-muted">End of day status — what happens next with this work.</p>
                      <div className="flex flex-wrap gap-2">
                        {([
                          ["return", "Need to Return"],
                          ["parts", "Parts on order"],
                          ["approval", "Waiting on approval"],
                          ["completed", "Completed"],
                        ] as const).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={line.status === value}
                            className={`min-h-11 rounded-sm border px-3 text-sm font-medium ${line.status === value ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface text-ink"}`}
                            onClick={() => updateLabor(job.id, line.id, { status: value })}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {locked && !summary ? <p className="text-xs text-muted">Locked — this day has passed. Add a new labor line for today. An administrator can still edit this one.</p> : null}
                </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {started ? (
          <section className="mt-5 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">Parts</h2>
              {!summary ? (
                <button type="button" className="no-print min-h-11 text-sm font-medium text-ink" onClick={() => addPart(job.id)}>
                  Add part
                </button>
              ) : null}
            </div>
            {job.parts.length === 0 ? <p className="mt-2 text-sm text-muted">No parts yet.</p> : null}
            <div className="mt-2 grid gap-3">
              {job.parts.map((line) => {
                const blankPrice = !line.noCharge && line.price <= 0 && (line.description.trim() || line.partNumber.trim());
                return (
                  <div key={line.id} className={`grid gap-2 rounded-lg p-2 ${blankPrice && !customerView ? "needs-price bg-check" : ""}`}>
                    {summary ? (
                      <p className="flex min-w-0 items-baseline justify-between gap-2 text-sm text-ink">
                        <span className="min-w-0 wrap-anywhere">
                          {[line.partNumber.trim(), line.description.trim()].filter(Boolean).join(" ") || "Part"} — {line.qty}
                          {customerView ? "" : line.noCharge ? " — No charge" : ` × ${money(line.price)} — ${money(partAmount(line))} before tax${line.taxable === false ? "" : ` · ${money(partWithTax(line, taxRate))} with tax`}`}
                        </span>
                        {customerView ? null : <AddedBy code={line.addedBy} />}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <TextInput className="min-w-0 flex-1" aria-label="Part number" placeholder="Part number" value={line.partNumber} onChange={(event) => updatePart(job.id, line.id, { partNumber: event.target.value })} />
                          <AddedBy code={line.addedBy} />
                        </div>
                        <TextInput aria-label="Part description" placeholder="Part description" value={line.description} onChange={(event) => updatePart(job.id, line.id, { description: event.target.value })} />
                        <div className={`grid gap-2 ${editor ? "grid-cols-[1fr_1fr_auto]" : "grid-cols-[1fr_auto]"}`}>
                          <NumberField label="Quantity" value={line.qty} onCommit={(qty) => updatePart(job.id, line.id, { qty })} />
                          {editor ? <NumberField label="Price" value={line.price} required={Boolean(blankPrice)} onCommit={(price) => updatePart(job.id, line.id, { price, noCharge: false })} /> : null}
                          <button type="button" className="no-print inline-flex min-h-11 items-center text-muted" aria-label="Remove part" onClick={() => removePart(job.id, line.id)}>
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        {editor ? (
                          <button
                            type="button"
                            aria-pressed={line.noCharge === true}
                            className="min-h-11 self-start text-sm font-medium text-ink"
                            onClick={() => updatePart(job.id, line.id, { noCharge: !line.noCharge, price: line.noCharge ? line.price : 0 })}
                          >
                            {line.noCharge ? "Remove no charge" : "No charge"}
                          </button>
                        ) : null}
                        {!line.noCharge ? (
                          <label className="inline-flex min-h-11 items-center gap-2 text-sm text-ink">
                            <input
                              type="checkbox"
                              className="size-4"
                              checked={line.taxable !== false}
                              onChange={(event) => updatePart(job.id, line.id, { taxable: event.target.checked })}
                            />
                            Tax {taxRate}%
                          </label>
                        ) : null}
                        {!line.noCharge && (line.price > 0 || line.description.trim() || line.partNumber.trim()) ? (
                          <p className="text-sm text-muted">
                            {money(partAmount(line))} before tax
                            {line.taxable === false ? " · tax off" : ` · ${money(partWithTax(line, taxRate))} with tax`}
                          </p>
                        ) : null}
                        {!editor && (line.noCharge || blankPrice) ? <p className="text-sm text-muted">{line.noCharge ? "No charge" : "No price yet"}</p> : null}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {started ? (
          <section className="mt-5 border-t border-line pt-4 text-sm">
            {job.workNotes.trim() || !summary ? (
              <div className="mt-3">
                {summary ? (
                  job.workNotes.trim() ? (
                    <>
                      <p className="font-medium text-ink">Truck Notes</p>
                      <p className="whitespace-pre-wrap wrap-anywhere text-ink">{job.workNotes}</p>
                    </>
                  ) : null
                ) : (
                  <Field label="Truck Notes">
                    <TextArea value={job.workNotes} onChange={(event) => updateJob(job.id, { workNotes: event.target.value })} />
                  </Field>
                )}
              </div>
            ) : null}
            {job.orderType === "pm" && job.pmPlan ? (
              <PmList
                plan={job.pmPlan}
                checks={job.pmChecks[job.pmPlan] ?? {}}
                locked={summary}
                onChange={(item, next) =>
                  updateJob(job.id, {
                    pmChecks: {
                      ...job.pmChecks,
                      [job.pmPlan!]: { ...(job.pmChecks[job.pmPlan!] ?? {}), [item]: next },
                    },
                  })
                }
              />
            ) : null}
            {customerView ? null : (
            <div className="mt-4 grid gap-1 text-right">
              <p>Labor {money(bill.labor)}</p>
              {bill.pm > 0 ? <p>PM {money(bill.pm)}</p> : null}
              <p>Parts {money(bill.parts)}</p>
              <p>Parts tax {money(bill.tax)}</p>
              <p className="text-base font-medium text-ink">Total {money(bill.total)}</p>
            </div>
            )}
          </section>
        ) : null}

        {job.signature ? (
          <section className="mt-5 border-t border-line pt-4">
            {job.signature?.startsWith("data:image/") ? (
              <img src={job.signature} alt="Customer signature" className="h-24 w-full object-contain" />
            ) : null}
            {job.signerName.trim() ? <p className="text-sm text-ink">Signed by {job.signerName}</p> : null}
            {job.signedAt ? <p className="text-sm text-muted">{timeLabel(job.signedAt)}</p> : null}
            {!locked && needsPrice && !customerView ? <p className="mt-2 text-sm text-muted">Signed. Waiting on part prices before this can close.</p> : null}
          </section>
        ) : null}
      </article>

      <div className="no-print mt-4 grid gap-3">
        {editor && !customerView && (job.status === "new" || job.status === "pending") && members.length > 0 ? (
          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="text-lg font-medium text-ink">Link to</h2>
            <p className="mt-1 text-sm text-muted">
              Choose a person. This work order stays {job.status === "new" ? "new" : "pending"}.
            </p>
            <div className="mt-3 grid gap-2">
              {members.map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  disabled={linking}
                  aria-pressed={job.assignedUserId === member.userId}
                  onClick={() => void linkPerson(member.userId)}
                  className={
                    job.assignedUserId === member.userId
                      ? "min-h-11 rounded-sm border border-accent bg-accent px-3 text-left text-sm font-medium text-accent-fg"
                      : "min-h-11 rounded-sm border border-line bg-surface px-3 text-left text-sm font-medium text-ink"
                  }
                >
                  {member.name || member.shortCode}
                  {member.shortCode ? ` · ${member.shortCode}` : ""}
                </button>
              ))}
            </div>
            {linkError ? <p className="mt-2 text-sm text-danger">{linkError}</p> : null}
          </section>
        ) : null}
        {customerView ? (
          <>
            {!locked ? (
              <Button className="w-full" disabled={saving} onClick={() => void saveForLater()}>
                {saving ? "Saving" : "Save"}
              </Button>
            ) : null}
            <section className="rounded-xl border border-line bg-surface p-4">
              <h2 className="text-lg font-medium text-ink">Signature</h2>
              <p className="mt-1 text-sm text-muted">Review the work above, then sign.</p>
              <div className="mt-3">
                <SignaturePad onChange={setSignature} />
              </div>
              <div className="mt-3">
                <Field label="Name of person signing" required>
                  <TextInput value={signerName} required onChange={(event) => setSignerName(event.target.value)} />
                </Field>
              </div>
              {signError ? <p className="mt-2 text-sm text-danger">{signError}</p> : null}
              <Button className="mt-3 w-full" onClick={() => void sign()}>
                Sign
              </Button>
            </section>
            <Button variant="secondary" className="w-full" onClick={() => void commitEdits().then(() => setCustomerView(false))}>
              Back to editing
            </Button>
          </>
        ) : (
          <>
        {!locked ? (
          <Button className="w-full" disabled={saving} onClick={() => void saveForLater()}>
            {saving ? "Saving" : "Save"}
          </Button>
        ) : null}
        {!started ? (
          <Button className="w-full" onClick={() => void commitEdits().then(() => startJob(job.id))}>
            Start job
          </Button>
        ) : null}
        {started && !locked && !job.signature ? (
          <Button className="w-full" onClick={() => void commitEdits().then(() => setCustomerView(true))}>
            Show customer
          </Button>
        ) : null}
        {started && !locked && job.signature ? (
          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="text-lg font-medium text-ink">Close invoice</h2>
            {needsPrice ? (
              <p className="mt-1 text-sm text-muted">
                {editor ? "A part still needs a price. Add the prices, then close this." : "A part still needs a price. The office adds the prices and closes this."}
              </p>
            ) : editor ? (
              <>
                <p className="mt-1 text-sm text-muted">The customer has signed. Close it when the prices look right.</p>
                <Button className="mt-3 w-full" onClick={() => void commitEdits().then(() => closeJob(job.id))}>
                  Close invoice
                </Button>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted">The customer has signed. The office closes this invoice.</p>
            )}
          </section>
        ) : null}
        {job.status === "completed" && editor ? (
          <Button variant="secondary" className="w-full" onClick={() => reopenJob(job.id)}>
            Reopen
          </Button>
        ) : null}
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => {
            void commitEdits().then(() => {
              const latest = useShop.getState().jobs.find((item) => item.id === job.id) ?? job;
              const text = invoicePlainText(latest, useShop.getState().settings);
              if (navigator.share) void navigator.share({ title: invoiceLabel(latest.number, latest.creatorInitials), text }).catch(() => undefined);
              else void navigator.clipboard.writeText(text);
            });
          }}
        >
          Share invoice text
        </Button>
        {editor && job.status !== "void" ? (
        <Button
          variant="ghost"
          className="w-full text-danger"
          onClick={() => {
            if (job.status === "completed") {
              if (!window.confirm(voidConfirmText(Boolean(job.qbSentAt)))) return;
              voidJob(job.id);
              return;
            }
            if (!window.confirm("Delete this work order?")) return;
            deleteJob(job.id);
            void navigate({ to: "/", search: { tab: from, order: null, list: null } });
          }}
        >
          {job.status === "completed" ? "Void invoice" : "Delete work order"}
        </Button>
        ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function PmList({
  plan,
  checks,
  locked,
  onChange,
}: {
  plan: PmPlan;
  checks: Record<string, PmCheck>;
  locked: boolean;
  onChange: (item: string, next: PmCheck) => void;
}) {
  return (
    <div className="mt-4 grid gap-3">
      {PM_LISTS[plan].map((item) => {
        const check = checks[item] ?? { status: null, note: "" };
        return (
          <div key={item} className="rounded-lg border border-line p-3">
            <p className="text-sm font-medium text-ink">{item}</p>
            {locked ? (
              <p className="mt-1 text-sm text-muted">
                {PM_CHECK_OPTIONS.find((option) => option.id === check.status)?.label ?? "Not marked"}
                {check.note ? ` · ${check.note}` : ""}
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                {PM_CHECK_OPTIONS.map((option) => (
                  <label key={option.id} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={check.status === option.id}
                      onChange={() =>
                        onChange(item, {
                          status: check.status === option.id ? null : (option.id as PmCheckStatus),
                          note: check.note,
                        })
                      }
                    />
                    {option.label}
                  </label>
                ))}
                <input
                  value={check.note}
                  placeholder="Note"
                  maxLength={160}
                  aria-label={`${item} note`}
                  onChange={(event) => onChange(item, { status: check.status, note: event.target.value })}
                  className="min-h-11 min-w-28 flex-1 rounded-sm border border-line bg-surface px-3 text-base text-ink"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AddedBy({ code }: { code: string }) {
  const who = lineCode(code);
  if (!who) return null;
  return (
    <span title={`Added by ${who}`} className="shrink-0 rounded-sm bg-bg px-1.5 py-0.5 text-xs font-medium tracking-wide text-muted">
      {who}
    </span>
  );
}
