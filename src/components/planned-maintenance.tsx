import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { techCanSeeJob } from "@/lib/shop/assign";
import { invoiceLabel } from "@/lib/shop/money";
import { pmDueList, type PmBand } from "@/lib/shop/pm-due";
import { useShop } from "@/lib/shop/store";

const FILTERS: { id: PmBand | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "overdue", label: "6+ months" },
  { id: "due", label: "4–6 months" },
  { id: "open", label: "Open" },
  { id: "recent", label: "Under 4 months" },
];

const BAND_CLASS: Record<PmBand, string> = {
  overdue: "border-[#e2b1ab] bg-[#f8ddd9]",
  due: "border-[#b7cfe0] bg-[#d9e8f4]",
  open: "border-line bg-surface",
  recent: "border-line bg-surface",
};

export function PlannedMaintenance() {
  const jobs = useShop((state) => state.jobs);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const [band, setBand] = useState<PmBand | "all">("all");
  const rows = useMemo(() => pmDueList(jobs.filter((job) => techCanSeeJob(job, userId, role))), [jobs, userId, role]);
  const shown = band === "all" ? rows : rows.filter((row) => row.band === band);
  const count = (id: PmBand | "all") => (id === "all" ? rows.length : rows.filter((row) => row.band === id).length);

  return (
    <div className="mt-4 grid gap-4">
      <p className="text-sm text-muted">
        Trucks that already had a PM. The color is how long since the last one was closed. Trucks you have never serviced for a PM are not listed.
      </p>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={band === item.id}
            onClick={() => setBand(item.id)}
            className={
              band === item.id
                ? "min-h-11 rounded-sm border border-accent bg-accent px-3 text-sm font-medium text-accent-fg"
                : "min-h-11 rounded-sm border border-line bg-surface px-3 text-sm font-medium text-ink"
            }
          >
            {item.label} {count(item.id)}
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="text-sm text-muted">None in this group.</p> : null}
      <ul className="grid gap-2">
        {shown.map((row) => (
          <li key={row.key}>
            <Link
              to="/jobs/$jobId"
              params={{ jobId: row.jobId }}
              search={{ from: "planned-maintenance" }}
              className={`block rounded-xl border px-4 py-3 ${BAND_CLASS[row.band]}`}
            >
              <span className="block text-base font-medium text-ink">{row.company}</span>
              {row.truck ? <span className="mt-1 block text-sm text-ink">{row.truck}</span> : null}
              <span className="mt-1 block text-sm text-muted">
                {row.open ? "Open" : "Closed"} · {row.days} {row.days === 1 ? "day" : "days"} · {invoiceLabel(row.number, row.creatorInitials)}
                {row.pmCount > 1 ? ` · ${row.pmCount} PMs` : ""}
              </span>
              {row.phone ? <span className="mt-1 block text-sm text-muted">{row.phone}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
