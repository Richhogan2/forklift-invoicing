import { timeLabel } from "@/lib/shop/money";
import type { DocLog } from "@/lib/shop/types";

export function DocLogList({ log }: { log?: DocLog[] }) {
  const rows = log ?? [];
  return (
    <section className="mt-4 border-t border-line pt-3">
      <h3 className="text-sm font-medium text-ink">Log</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No updates logged yet.</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {rows.map((row) => {
            const name = row.person.trim();
            const code = row.initials.trim();
            const who = name && code && name.toUpperCase() !== code ? `${code} ${name}` : name || code || "Someone";
            return (
              <li key={row.id} className="text-sm text-ink">
                <span className="font-medium">{row.action}</span>
                <span className="text-muted">
                  {" "}
                  · {who} · {timeLabel(row.at)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
