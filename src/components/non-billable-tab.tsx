import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useShop } from "@/lib/shop/store";

export function NonBillableTab() {
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState(0);
  const [note, setNote] = useState("");
  const add = useShop((state) => state.addNonBillable);
  const navigate = useNavigate();

  function submit() {
    if (hours <= 0 || !note.trim()) return;
    if (!window.confirm("Save these hours? You won't be able to change them later — an administrator can correct them if needed.")) return;
    void add(day, hours, note).then(() => {
      void navigate({ to: "/", search: { tab: null, order: null, list: null } });
    });
  }

  return (
    <div className="mt-5">
      <p className="text-sm text-muted">Time not billed to a work order. After you save, only an administrator can change it.</p>
      <div className="mt-4 grid gap-3">
        <p className="text-sm">
          <span className="block text-muted">Day</span>
          <span className="mt-1 block text-base text-ink">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
        </p>
        <label className="block text-sm">
          <span className="mb-1 block text-ink">Hours</span>
          <input type="number" min="0" step="0.5" value={hours || ""} onChange={(e) => setHours(Number(e.target.value) || 0)} className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-ink">What you did</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-base text-ink" />
        </label>
        <button type="button" onClick={submit} className="min-h-12 rounded-sm bg-accent text-base font-medium text-accent-fg">
          Save non-billable hours
        </button>
      </div>
    </div>
  );
}
