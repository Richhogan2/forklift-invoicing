import { useEffect, useMemo, useState } from "react";
import { JobCard } from "@/components/ui";
import { dayKey, dayLabel } from "@/lib/shop/money";
import { techCanSeeJob } from "@/lib/shop/assign";
import { useShop } from "@/lib/shop/store";
import { STATUS_LABEL, type Job, type JobStatus } from "@/lib/shop/types";

type Arrange = "date" | "status";
type SortDir = "newest" | "oldest";
type Filter = "all" | JobStatus;

const FILTERS: Filter[] = ["all", "new", "pending", "completed", "void"];
const STATUS_ORDER: JobStatus[] = ["new", "pending", "completed", "void"];

function compareCreated(a: Job, b: Job, dir: SortDir) {
  const delta = a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  return dir === "oldest" ? delta : -delta;
}

export function TechDesk({ initialFilter = "all" }: { initialFilter?: Filter }) {
  const jobs = useShop((state) => state.jobs);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [arrange, setArrange] = useState<Arrange>("date");
  const [dir, setDir] = useState<SortDir>("newest");
  const allowed = useMemo(() => jobs.filter((job) => techCanSeeJob(job, userId, role)), [jobs, userId, role]);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const visible = useMemo(() => {
    const list = allowed.filter((job) => (filter === "all" ? true : job.status === filter));
    return [...list].sort((a, b) => compareCreated(a, b, dir));
  }, [allowed, filter, dir]);

  const dateGroups = useMemo(() => {
    const groups = new Map<string, Job[]>();
    for (const job of visible) {
      const key = dayKey(job.createdAt);
      const bucket = groups.get(key);
      if (bucket) bucket.push(job);
      else groups.set(key, [job]);
    }
    return [...groups.entries()];
  }, [visible]);

  const counts = useMemo(() => {
    return {
      all: allowed.length,
      new: allowed.filter((job) => job.status === "new").length,
      pending: allowed.filter((job) => job.status === "pending").length,
      completed: allowed.filter((job) => job.status === "completed").length,
      void: allowed.filter((job) => job.status === "void").length,
    };
  }, [allowed]);

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => {
          const selected = filter === option;
          const label = option === "all" ? "All" : STATUS_LABEL[option];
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

      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Arrange</span>
          <select
            value={arrange}
            onChange={(event) => setArrange(event.target.value as Arrange)}
            className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
          >
            <option value="date">By date</option>
            <option value="status">By status</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Date order</span>
          <select
            value={dir}
            onChange={(event) => setDir(event.target.value as SortDir)}
            className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          {jobs.length === 0
            ? "No work orders yet."
            : "Nothing matches this filter."}
        </p>
      ) : arrange === "date" ? (
        <div className="mt-5 grid gap-5">
          {dateGroups.map(([key, group]) => (
            <section key={key}>
              <h2 className="text-sm font-medium text-muted">{dayLabel(group[0].createdAt)}</h2>
              <div className="mt-2 grid gap-2">
                {group.map((job) => (
                  <JobCard key={job.id} job={job} from="find-wo" />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-5 grid gap-5">
          {STATUS_ORDER.filter((status) => filter === "all" || filter === status).map((status) => {
            const group = visible.filter((job) => job.status === status);
            if (group.length === 0) return null;
            return (
              <section key={status}>
                <h2 className="text-sm font-medium text-muted">{STATUS_LABEL[status]}</h2>
                <div className="mt-2 grid gap-2">
                  {group.map((job) => (
                    <JobCard key={job.id} job={job} from="find-wo" />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-sm text-muted">
        Choose which invoices go to QuickBooks from Send to QB.
      </p>
    </div>
  );
}
