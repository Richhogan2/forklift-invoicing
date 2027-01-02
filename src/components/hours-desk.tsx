import { useState } from "react";
import { DAY_GOAL, WEEK_GOAL, hoursBoard, hoursOnDay, type DayBar, type DeskCounts, type TechHours } from "@/lib/shop/hours";
import { invoiceLabel } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";

function hoursLabel(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function DayStrip({ days, todayKey }: { days: DayBar[]; todayKey: string }) {
  return (
    <div className="mt-4 grid grid-cols-7 gap-1">
      {days.map((day) => {
        const total = day.hours;
        const today = day.key === todayKey;
        const segments = [
          { hours: day.billed, color: "bg-accent" },
          { hours: day.warranty, color: "bg-amber-500" },
          { hours: day.afterHours, color: "bg-violet-500" },
          { hours: day.nonBillable, color: "bg-emerald-500" },
        ].filter((seg) => seg.hours > 0);
        return (
          <div key={day.key} className="text-center">
            <div className={`mx-auto flex h-16 w-3 flex-col-reverse items-stretch overflow-hidden rounded-sm bg-bg ${today ? "ring-2 ring-accent" : ""}`}>
              {segments.map((seg, index) => (
                <div key={index} className={`w-full ${seg.color}`} style={{ height: `${Math.min(100, (seg.hours / DAY_GOAL) * 100)}%` }} />
              ))}
              {total === 0 ? null : null}
            </div>
            <p className="mt-1 text-[10px] font-medium text-muted">{day.label}</p>
            <p className="text-xs text-ink">{total > 0 ? hoursLabel(total) : ""}</p>
          </div>
        );
      })}
    </div>
  );
}

function TechCard({ person, todayKey, mine }: { person: TechHours; todayKey: string; mine?: boolean }) {
  const short = Math.max(0, Math.round((DAY_GOAL - person.today) * 10) / 10);
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-lg font-medium text-ink">{mine ? "Today" : person.name}</h2>
      <p className="mt-2 text-3xl font-medium tracking-tight text-ink">
        {hoursLabel(person.today)}
        <span className="text-base font-normal text-muted"> / {DAY_GOAL} hrs</span>
      </p>
      <p className="text-sm text-muted">
        {person.today >= DAY_GOAL ? "8 hours is on the invoices." : `${hoursLabel(short)} hours still open today.`}
      </p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-bg">
        <div className={`h-full ${person.today >= DAY_GOAL ? "bg-done" : "bg-accent"}`} style={{ width: `${Math.min(100, (person.today / DAY_GOAL) * 100)}%` }} />
      </div>
      <DayStrip days={person.days} todayKey={todayKey} />
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-accent" /> Billed</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-amber-500" /> Warranty / free</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-violet-500" /> After hours</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-emerald-500" /> Non-billable</span>
      </p>
      <p className="mt-3 text-sm text-ink">
        This week {hoursLabel(person.week)} / {WEEK_GOAL} hrs
        <span className="text-muted"> · {hoursLabel(person.total)} hrs on invoices</span>
      </p>
      {(person.warranty > 0 || person.afterHours > 0 || person.nonBillable > 0) ? (
        <p className="mt-1 text-sm text-muted">
          {person.warranty > 0 ? `${hoursLabel(person.warranty)} warranty/free` : ""}
          {person.warranty > 0 && (person.afterHours > 0 || person.nonBillable > 0) ? " · " : ""}
          {person.afterHours > 0 ? `${hoursLabel(person.afterHours)} after hours` : ""}
          {person.afterHours > 0 && person.nonBillable > 0 ? " · " : ""}
          {person.nonBillable > 0 ? `${hoursLabel(person.nonBillable)} non-billable` : ""}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-ink">
          <span className="block text-2xl font-medium">{person.pending}</span>
          Pending
        </p>
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-ink">
          <span className="block text-2xl font-medium">{person.closed}</span>
          Closed
        </p>
      </div>
    </section>
  );
}

function DeskCard({ person, mine }: { person: DeskCounts; mine?: boolean }) {
  const rows = [
    ["Invoices created", person.created],
    ["Invoices linked", person.linked],
    ["Parts orders", person.parts],
    ["Purchase orders", person.purchaseOrders],
  ] as const;
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-lg font-medium text-ink">{mine ? "Your desk" : person.name}</h2>
      <p className="mt-2 text-sm text-ink">
        Today {person.todayTasks} tasks
        <span className="text-muted"> · typical day ~{person.typicalDay}</span>
      </p>
      <p className="mt-1 text-xs text-muted">Typical day is the average of the last 7 days. No target — just a guideline from recent volume.</p>
      <p className="mt-1 text-sm text-muted">Counted from initials {person.code}. A parts order or PO does not need a linked person.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {rows.map(([label, count]) => (
          <p key={label} className="rounded-lg bg-bg px-3 py-2 text-sm text-ink">
            <span className="block text-2xl font-medium">{count}</span>
            {label}
          </p>
        ))}
      </div>
    </section>
  );
}



function EditNonBillable({ id, hours, description, onSave }: { id: string; hours: number; description: string; onSave: (hours: number, description: string) => void }) {
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(hours);
  const [note, setNote] = useState(description);
  if (!open) {
    return (
      <button type="button" className="mt-1 text-xs font-medium text-accent" onClick={() => setOpen(true)}>
        Edit
      </button>
    );
  }
  return (
    <div className="mt-2 grid gap-2">
      <input type="number" min="0" step="0.5" value={h || ""} onChange={(e) => setH(Number(e.target.value) || 0)} className="min-h-10 rounded-sm border border-line bg-surface px-2 text-sm" />
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="rounded-sm border border-line bg-surface px-2 py-1 text-sm" />
      <div className="flex gap-2">
        <button type="button" className="min-h-9 rounded-sm bg-accent px-3 text-sm text-accent-fg" onClick={() => { onSave(h, note); setOpen(false); }}>Save</button>
        <button type="button" className="min-h-9 rounded-sm border border-line px-3 text-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

export function HoursDesk() {
  const role = useShop((state) => state.role);
  const updateNonBillable = useShop((state) => state.updateNonBillable);
  const userId = useShop((state) => state.userId);
  const shortCode = useShop((state) => state.shortCode);
  const userName = useShop((state) => state.userName);
  const jobs = useShop((state) => state.jobs);
  const nonBillable = useShop((state) => state.nonBillable);
  const partsOrders = useShop((state) => state.partsOrders);
  const purchaseOrders = useShop((state) => state.purchaseOrders);
  const members = useShop((state) => state.members);
  const people = members.length > 0 ? members : [{ userId, name: userName, role, email: "", shortCode }];
  const [weekDate, setWeekDate] = useState(new Date().toISOString().slice(0, 10));
  const weekNow = new Date(`${weekDate}T12:00:00`);
  const board = hoursBoard(jobs, partsOrders, purchaseOrders, people, nonBillable, Number.isNaN(weekNow.getTime()) ? new Date() : weekNow);
  const mineTech = board.techs.find((person) => person.userId === userId) ?? board.admins.find((person) => person.userId === userId) ?? board.dispatcherHours.find((person) => person.userId === userId);
  const mineDesk = board.dispatchers.find((person) => person.userId === userId);
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const looked = hoursOnDay(jobs, people, day, nonBillable);
  const dayLabel = new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  if (role === "tech") {
    return (
      <div className="mt-5 grid gap-4">
        <label className="block text-sm">
          <span className="mb-1 block text-ink">Week of</span>
          <input
            type="date"
            value={weekDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setWeekDate(event.target.value || new Date().toISOString().slice(0, 10))}
            className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
          />
        </label>
        {mineTech ? <TechCard person={mineTech} todayKey={board.todayKey} mine /> : <p className="text-sm text-muted">No hours yet.</p>}
      </div>
    );
  }

  if (role === "dispatcher") {
    return (
      <div className="mt-5 grid gap-4">
        <label className="block text-sm">
          <span className="mb-1 block text-ink">Week of</span>
          <input
            type="date"
            value={weekDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setWeekDate(event.target.value || new Date().toISOString().slice(0, 10))}
            className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
          />
        </label>
        {mineTech ? <TechCard person={mineTech} todayKey={board.todayKey} mine /> : <p className="text-sm text-muted">No hours yet.</p>}
        {mineDesk ? <DeskCard person={mineDesk} mine /> : null}
      </div>
    );
  }

  return (
    <div className="mt-5 grid gap-4">
      
      <label className="block text-sm">
        <span className="mb-1 block text-ink">Week of</span>
        <input
          type="date"
          value={weekDate}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(event) => {
            const next = event.target.value || new Date().toISOString().slice(0, 10);
            setWeekDate(next);
            setDay(next);
          }}
          className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
        />
      </label>
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Look up a day</h2>
        <p className="mt-1 text-sm text-muted">Hours each tech or administrator wrote on invoices that day.</p>
        <label className="mt-3 block text-sm">
          <span className="mb-1 block text-ink">Day</span>
          <input
            type="date"
            value={day}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => {
              const next = event.target.value || new Date().toISOString().slice(0, 10);
              setDay(next);
              setWeekDate(next);
            }}
            className="min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink"
          />
        </label>
        <p className="mt-3 text-sm font-medium text-ink">{Number.isNaN(new Date(`${day}T12:00:00`).getTime()) ? "Pick a day" : dayLabel}</p>
        <div className="mt-3 grid gap-3">
          {looked.map((person) => (
            <div key={person.userId} className="rounded-lg bg-bg px-3 py-3">
              <p className="text-sm font-medium text-ink">
                {person.name}
                <span className="text-muted"> · {person.code}</span>
              </p>
              <p className="mt-1 text-2xl font-medium text-ink">
                {hoursLabel(person.hours)}
                <span className="text-base font-normal text-muted"> / {DAY_GOAL} hrs</span>
              </p>
              {person.lines.length === 0 ? <p className="mt-1 text-sm text-muted">No hours that day.</p> : null}
              <ul className="mt-2 grid gap-2">
                {person.lines.map((line, index) => (
                  <li key={`${line.jobId}-${index}`} className="text-sm text-ink">
                    <span className="font-medium">{invoiceLabel(line.number, line.initials)}</span>
                    {line.company ? <span className="text-muted"> · {line.company}</span> : null}
                    <span className="text-muted"> · {hoursLabel(line.hours)} hrs</span>
                    <span className="mt-1 block whitespace-pre-wrap text-muted">{line.description}</span>
                    {role === "owner" && line.nonBillableId ? (
                      <EditNonBillable
                        id={line.nonBillableId}
                        hours={line.hours}
                        description={line.description}
                        onSave={(hours, description) => void updateNonBillable(line.nonBillableId!, hours, description)}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted">Techs</h2>
        {board.techs.length === 0 ? <p className="text-sm text-muted">No techs yet.</p> : null}
        {board.techs.map((person) => (
          <TechCard key={person.userId} person={person} todayKey={board.todayKey} />
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted">Administrators</h2>
        {board.admins.length === 0 ? <p className="text-sm text-muted">No administrators yet.</p> : null}
        {board.admins.map((person) => (
          <TechCard key={person.userId} person={person} todayKey={board.todayKey} />
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted">Dispatchers</h2>
        {board.dispatcherHours.length === 0 && board.dispatchers.length === 0 ? <p className="text-sm text-muted">No dispatchers yet.</p> : null}
        {board.dispatcherHours.map((person) => (
          <TechCard key={person.userId} person={person} todayKey={board.todayKey} />
        ))}
        {board.dispatchers.map((person) => (
          <DeskCard key={person.userId} person={person} />
        ))}
      </section>
    </div>
  );
}
