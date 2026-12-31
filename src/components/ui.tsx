import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/cn";
import { fieldText, MAX_MONEY } from "@/lib/shop/fields";
import { invoiceLabel, money, timeLabel, totals } from "@/lib/shop/money";
import { QbNoticeBanner } from "@/components/qb-notice";
import { unpricedPartCount } from "@/lib/shop/books";
import { workOrderQbNotice } from "@/lib/shop/qb-status";
import { ORDER_TYPE_LABEL, STATUS_LABEL, type HomeTab, type Job, type JobStatus } from "@/lib/shop/types";

export function Screen({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="no-print h-1 bg-accent" />
      <div className="safe-pad mx-auto w-full max-w-2xl px-4 py-5">{children}</div>
    </>
  );
}

const controlClass =
  "min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink placeholder:text-faint";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "press inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-sm font-medium transition-transform duration-150 disabled:pointer-events-none disabled:opacity-40",
        variant === "primary" && "bg-accent text-accent-fg",
        variant === "secondary" && "border border-line bg-surface text-ink",
        variant === "ghost" && "text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function TextInput({ maxLength, inputMode, onChange, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const limit = maxLength ?? (inputMode === "tel" ? 20 : inputMode === "numeric" ? 12 : inputMode === "email" ? 160 : 200);
  return (
    <input
      {...props}
      inputMode={inputMode}
      maxLength={limit}
      className={cn(controlClass, props.required && "bg-required", props.className)}
      onChange={(event) => {
        const next = fieldText(event.target.value, inputMode).slice(0, limit);
        if (next !== event.target.value) event.target.value = next;
        onChange?.(event);
      }}
    />
  );
}

export function TextArea({ maxLength, onChange, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const limit = maxLength ?? 4000;
  return (
    <textarea
      {...props}
      maxLength={limit}
      className={cn(controlClass, "min-h-24 py-2 leading-normal", props.required && "bg-required", props.className)}
      onChange={(event) => {
        const next = event.target.value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, limit);
        if (next !== event.target.value) event.target.value = next;
        onChange?.(event);
      }}
    />
  );
}

export function Field({
  label,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">
        {label}
        {required ? <span className="font-normal text-danger"> · Required</span> : null}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-sm text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-sm text-faint">{hint}</span>
      ) : null}
    </label>
  );
}

export function NumberField({
  value,
  onCommit,
  label,
  className,
  max = MAX_MONEY,
  required = false,
}: {
  value: number;
  onCommit: (next: number) => void;
  label: string;
  className?: string;
  max?: number;
  required?: boolean;
}) {
  const [text, setText] = useState(String(value));
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (document.activeElement === ref.current) return;
    setText(String(value));
  }, [value]);

  function commit(raw: string) {
    if (raw === "" || raw === ".") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const safe = Math.min(max, Math.max(0, Math.round((parsed + Number.EPSILON) * 100) / 100));
    onCommit(safe);
    if (parsed > max) setText(String(safe));
  }

  return (
    <input
      ref={ref}
      aria-label={label}
      inputMode="decimal"
      value={text}
      className={cn(controlClass, "tabular-nums", required && "bg-required", className)}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^\d*\.?\d{0,2}$/.test(next)) return;
        setText(next);
        commit(next);
      }}
      onBlur={() => {
        const parsed = Number(text);
        const safe = Number.isFinite(parsed) ? Math.min(max, Math.max(0, Math.round((parsed + Number.EPSILON) * 100) / 100)) : 0;
        onCommit(safe);
        setText(String(safe));
      }}
    />
  );
}

export function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        status === "completed" ? "border-done/30 text-done" : "border-line text-ink",
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function JobCard({ job, from }: { job: Job; from: HomeTab }) {
  const total = totals(job).total;
  const needsPrice = unpricedPartCount(job.parts) > 0;
  return (
    <Link
      to="/jobs/$jobId"
      params={{ jobId: job.id }}
      search={{ from }}
      className={`block rounded-xl border p-4 ${needsPrice ? "needs-price border-[#c4a15a] bg-check" : "border-line bg-surface"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-xs font-medium text-muted">
          {invoiceLabel(job.number, job.creatorInitials)} · {ORDER_TYPE_LABEL[job.orderType === "pm" ? "pm" : "repair"]}
        </p>
        <StatusBadge status={job.status} />
      </div>
      <p className="mt-2 font-medium text-ink">{(job.company ?? "").trim() || job.customerName}</p>
      {(job.company ?? "").trim() && job.customerName.trim() ? (
        <p className="text-sm text-muted">{job.customerName}</p>
      ) : null}
      <p className="mt-1 line-clamp-2 text-sm text-muted">{job.description}</p>
      {job.assignedName ? <p className="mt-1 text-sm text-ink">Linked to {job.assignedName}</p> : null}
      <div className="mt-3 flex items-center justify-between gap-3 text-sm">
        <time dateTime={job.createdAt} className="text-faint">
          {timeLabel(job.createdAt)}
        </time>
        <span className="text-right">
          {job.startedAt ? <span className="font-medium tabular-nums text-ink">{money(total)}</span> : null}
          {needsPrice ? <span className="mt-1 block font-medium text-ink">Parts $0</span> : null}
        </span>
      </div>
      <QbNoticeBanner compact notice={workOrderQbNotice(job)} sentAt={job.qbSentAt} />
    </Link>
  );
}
