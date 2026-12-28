import { Field } from "@/components/ui";
import { techCanSeeJob } from "@/lib/shop/assign";
import { invoiceLabel } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";

export function WorkOrderPicker({ jobId, onChange }: { jobId: string; onChange: (id: string) => void }) {
  const jobs = useShop((state) => state.jobs);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const choices = jobs
    .filter((job) => techCanSeeJob(job, userId, role) && (job.status !== "completed" || job.id === jobId))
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
