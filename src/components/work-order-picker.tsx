import { Field } from "@/components/ui";
import { invoiceLabel } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";

export function WorkOrderPicker({ jobId, onChange }: { jobId: string; onChange: (id: string) => void }) {
  const jobs = useShop((state) => state.jobs);
  const choices = jobs
    .filter((job) => job.status !== "completed" || job.id === jobId)
    .sort((a, b) => b.number - a.number);

  return (
    <Field label="Work order number" hint="Optional. Open work orders, or none.">
      <select
        value={jobId}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
      >
        <option value="">None</option>
        {choices.map((job) => {
          const who = (job.company || job.customerName).trim();
          return (
            <option key={job.id} value={job.id}>
              {invoiceLabel(job.number, job.creatorInitials)}
              {who ? ` · ${who}` : ""}
              {job.status === "completed" ? " · Closed" : ""}
            </option>
          );
        })}
      </select>
    </Field>
  );
}
