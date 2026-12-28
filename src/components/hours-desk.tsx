import { DAY_GOAL, WEEK_GOAL, hoursBoard, type DayBar, type DeskCounts, type TechHours } from "@/lib/shop/hours";
import { useShop } from "@/lib/shop/store";

function hoursLabel(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function DayStrip({ days, todayKey }: { days: DayBar[]; todayKey: string }) {
  return (
    <div className="mt-4 grid grid-cols-7 gap-1">
      {days.map((day) => {
        const fill = Math.min(100, (day.hours / DAY_GOAL) * 100);
        const met = day.hours >= DAY_GOAL;
        const today = day.key === todayKey;
        return (
          <div key={day.key} className="text-center">
            <div className={`mx-auto flex h-16 w-3 items-end overflow-hidden rounded-sm bg-bg ${today ? "ring-2 ring-accent" : ""}`}>
              <div className={`w-full ${met ? "bg-done" : "bg-accent"}`} style={{ height: `${day.hours > 0 ? Math.max(fill, 8) : 0}%` }} />
            </div>
            <p className="mt-1 text-[10px] font-medium text-muted">{day.label}</p>
            <p className="text-xs text-ink">{day.hours > 0 ? hoursLabel(day.hours) : ""}</p>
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
      <p className="mt-3 text-sm text-ink">
        This week {hoursLabel(person.week)} / {WEEK_GOAL} hrs
        <span className="text-muted"> · {hoursLabel(person.total)} hrs on invoices</span>
      </p>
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

export function HoursDesk() {
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const shortCode = useShop((state) => state.shortCode);
  const userName = useShop((state) => state.userName);
  const jobs = useShop((state) => state.jobs);
  const partsOrders = useShop((state) => state.partsOrders);
  const purchaseOrders = useShop((state) => state.purchaseOrders);
  const members = useShop((state) => state.members);
  const people = members.length > 0 ? members : [{ userId, name: userName, role, email: "", shortCode }];
  const board = hoursBoard(jobs, partsOrders, purchaseOrders, people);
  const mineTech = board.techs.find((person) => person.userId === userId);
  const mineDesk = board.dispatchers.find((person) => person.userId === userId);

  if (role === "tech") {
    return (
      <div className="mt-5 grid gap-4">
        {mineTech ? <TechCard person={mineTech} todayKey={board.todayKey} mine /> : <p className="text-sm text-muted">No hours yet.</p>}
      </div>
    );
  }

  if (role === "dispatcher") {
    return <div className="mt-5">{mineDesk ? <DeskCard person={mineDesk} mine /> : <p className="text-sm text-muted">No desk totals yet.</p>}</div>;
  }

  return (
    <div className="mt-5 grid gap-4">
      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted">Techs</h2>
        {board.techs.length === 0 ? <p className="text-sm text-muted">No techs yet.</p> : null}
        {board.techs.map((person) => (
          <TechCard key={person.userId} person={person} todayKey={board.todayKey} />
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted">Dispatchers</h2>
        {board.dispatchers.length === 0 ? <p className="text-sm text-muted">No dispatchers yet.</p> : null}
        {board.dispatchers.map((person) => (
          <DeskCard key={person.userId} person={person} />
        ))}
      </section>
    </div>
  );
}
