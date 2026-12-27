import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

export function ShopHeader({
  title,
  eyebrow,
  onBack,
  backLabel = "Home",
  trailing,
  children,
}: {
  title: string;
  eyebrow?: string;
  onBack?: () => void;
  backLabel?: string;
  trailing?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="no-print -mx-4 -mt-5 mb-5 bg-accent px-4 pt-5 pb-5 text-accent-fg">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {onBack ? (
            <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent-fg" onClick={onBack}>
              <ArrowLeft className="size-4" aria-hidden />
              {backLabel}
            </button>
          ) : null}
          {eyebrow ? <p className="font-mono text-xs font-medium tracking-wide text-accent-fg/70">{eyebrow}</p> : null}
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-accent-fg">{title}</h1>
        </div>
        {trailing}
      </div>
      {children}
    </header>
  );
}
