import { useState, type FormEvent } from "react";
import { Button, Field, TextArea } from "@/components/ui";
import { MarkupPrice, type MarkupValue } from "@/components/markup-price";
import { WorkOrderPicker } from "@/components/work-order-picker";
import { decimalText, MAX_MONEY } from "@/lib/shop/fields";
import { billedFromCost, poLabel, timeLabel } from "@/lib/shop/money";
import { personInitials } from "@/lib/shop/prefix";
import { useShop } from "@/lib/shop/store";

const EMPTY_MONEY: MarkupValue = { cost: 0, markup: 0, price: 0, complete: false };

export function CreatePo() {
  const nextPo = useShop((state) => state.settings.nextPo);
  const offline = useShop((state) => state.offline);
  const userName = useShop((state) => state.userName);
  const userEmail = useShop((state) => state.userEmail);
  const shortCode = useShop((state) => state.shortCode);
  const role = useShop((state) => state.role);
  const editor = role === "owner" || role === "dispatcher";
  const offlineCode = shortCode || personInitials(userName, userEmail);
  const createPurchaseOrder = useShop((state) => state.createPurchaseOrder);
  const [description, setDescription] = useState("");
  const [moneyParts, setMoneyParts] = useState<MarkupValue>(EMPTY_MONEY);
  const [techCost, setTechCost] = useState("");
  const [jobId, setJobId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ number: number; createdAt: string; creatorInitials: string } | null>(null);

  const techNumber = Number(techCost);
  const techReady = techCost.trim() !== "" && Number.isFinite(techNumber) && techNumber >= 0 && techNumber <= MAX_MONEY;
  const canSave = description.trim().length > 0 && (editor ? moneyParts.complete : techReady) && !saving;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError("");
    const cost = editor ? moneyParts.cost : techNumber;
    const markup = editor ? moneyParts.markup : 0;
    const price = editor ? moneyParts.price : billedFromCost(techNumber, 0);
    try {
      const po = await createPurchaseOrder({
        description,
        price,
        cost,
        markup,
        jobId: jobId || null,
      });
      setSaved({ number: po.number, createdAt: po.createdAt, creatorInitials: po.creatorInitials });
      setDescription("");
      setMoneyParts(EMPTY_MONEY);
      setTechCost("");
      setJobId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the purchase order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 rounded-xl border border-line bg-surface p-4" noValidate>
      <h2 className="text-lg font-medium text-ink">New purchase order</h2>
      <p className="mt-1 text-sm text-muted">
        {offline
          ? `Offline numbers start with ${offlineCode}, so two phones do not get the same purchase order.`
          : `Next number is ${poLabel(nextPo || 1050)}. Date and time are stamped when you save.`}
      </p>
      <div className="mt-4 grid gap-3">
        <Field label="Description" required>
          <TextArea
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this purchase order is for"
            required
          />
        </Field>
        {editor ? (
          <MarkupPrice key={saved ? saved.number : "new"} initial={EMPTY_MONEY} onChange={setMoneyParts} />
        ) : (
          <Field label="Company cost" required>
            <input
              value={techCost}
              onChange={(event) => setTechCost(decimalText(event.target.value))}
              inputMode="decimal"
              placeholder="0.00"
              required
              className="min-h-11 w-full rounded-sm border border-line bg-required px-3 text-base text-ink"
            />
          </Field>
        )}
        <WorkOrderPicker jobId={jobId} onChange={setJobId} />
        <Button type="submit" className="w-full" disabled={!canSave}>
          {saving ? "Saving" : "Save"}
        </Button>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {saved ? (
          <p role="status" className="text-sm text-ink">
            {poLabel(saved.number, saved.creatorInitials)} saved {timeLabel(saved.createdAt)}.
          </p>
        ) : null}
      </div>
    </form>
  );
}