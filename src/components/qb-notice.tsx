import { timeLabel } from "@/lib/shop/money";
import type { QbNotice } from "@/lib/shop/qb-status";

export function QbNoticeBanner({
  notice,
  sentAt,
  compact = false,
  onConfirm,
}: {
  notice: QbNotice;
  sentAt: string | null;
  compact?: boolean;
  onConfirm?: () => void;
}) {
  if (notice === "none") return null;
  const when = sentAt ? timeLabel(sentAt) : "";
  if (compact) {
    return (
      <p className={`mt-2 text-xs font-medium ${notice === "changed" ? "text-danger" : notice === "sent" ? "text-done" : "text-ink"}`}>
        {notice === "changed" ? "Changed since QuickBooks" : notice === "sent" ? "In QuickBooks" : "Not in QuickBooks yet"}
      </p>
    );
  }
  if (notice === "changed") {
    return (
      <div className="no-print mt-3 rounded-xl border border-danger bg-required px-3 py-3">
        <p className="text-sm font-medium text-danger">Changed since QuickBooks</p>
        <p className="mt-1 text-sm text-ink">
          Sent {when}. Labor, parts, or customer details changed after that file. Update the QuickBooks invoice,
          then mark it checked. The next download will not change QuickBooks.
        </p>
        {onConfirm ? (
          <button
            type="button"
            className="press mt-3 inline-flex min-h-11 items-center justify-center rounded-sm border border-line bg-surface px-4 text-sm font-medium text-ink"
            onClick={onConfirm}
          >
            I updated QuickBooks
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <p className={`no-print mt-2 text-sm font-medium ${notice === "sent" ? "text-done" : "text-ink"}`}>
      {notice === "sent" ? `In QuickBooks · ${when}` : "Not in QuickBooks yet"}
    </p>
  );
}
