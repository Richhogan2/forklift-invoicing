import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { useShop } from "@/lib/shop/store";

export function Decisions() {
  const role = useShop((state) => state.role);
  const decisions = useShop((state) => state.decisions);
  const resolveDecision = useShop((state) => state.resolveDecision);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  if (role !== "owner") return <p className="mt-5 text-sm text-muted">Only an administrator can settle these.</p>;
  if (decisions.length === 0) return <p className="mt-5 text-sm text-muted">Nothing is waiting on you.</p>;

  async function choose(id: string, choice: "phone" | "shop") {
    setBusy(id);
    setError("");
    try {
      await resolveDecision(id, choice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that choice.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-5 grid gap-3">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {decisions.map((item) => (
        <article key={item.id} className="rounded-xl border border-line bg-surface p-4">
          <p className="text-sm text-muted">{item.person || "Someone"} · {item.place}</p>
          <h2 className="mt-1 text-base font-medium text-ink">{item.docLabel}</h2>
          <p className="mt-2 text-sm text-ink">{item.summary}</p>
          <dl className="mt-3 grid gap-2 text-sm">
            <div>
              <dt className="text-muted">On the phone</dt>
              <dd className="text-ink">{item.phoneText || "Empty"}</dd>
            </div>
            <div>
              <dt className="text-muted">On the shop</dt>
              <dd className="text-ink">{item.shopText || "Empty"}</dd>
            </div>
          </dl>
          {item.docKind === "job" ? (
            <Link
              to="/jobs/$jobId"
              params={{ jobId: item.docId }}
              search={{ from: "decisions" }}
              className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-ink underline"
            >
              Open this work order
            </Link>
          ) : (
            <p className="mt-3 text-sm text-muted">Purchase order {item.docLabel}</p>
          )}
          <div className="mt-3 grid gap-2">
            {item.allowPhone ? (
              <Button className="w-full" disabled={busy === item.id} onClick={() => void choose(item.id, "phone")}>
                Keep the phone copy
              </Button>
            ) : null}
            <Button variant="secondary" className="w-full" disabled={busy === item.id} onClick={() => void choose(item.id, "shop")}>
              {item.allowPhone ? "Keep the shop copy" : "Got it"}
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}
