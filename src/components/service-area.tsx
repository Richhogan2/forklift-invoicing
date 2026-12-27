import { useMemo, useState } from "react";
import { STATE_POINT, addressBook, serviceArea, type AreaKind, type ServiceArea as Area, type ServiceSpot } from "@/lib/shop/service-area";
import { stateRings } from "@/lib/shop/state-lines";
import { useShop } from "@/lib/shop/store";

const WIDTH = 360;
const HEIGHT = 280;
const PAD = 28;

const KINDS: { id: AreaKind; label: string }[] = [
  { id: "invoices", label: "Invoiced" },
  { id: "parts", label: "Parts" },
  { id: "both", label: "Both" },
];

const KIND_NOTE: Record<AreaKind, string> = {
  invoices: "Work order customers.",
  parts: "Parts order customers.",
  both: "Work orders and parts orders.",
};

const KIND_UNIT: Record<AreaKind, [string, string]> = {
  invoices: ["invoice", "invoices"],
  parts: ["order", "orders"],
  both: ["visit", "visits"],
};

export function ServiceArea() {
  const jobs = useShop((state) => state.jobs);
  const companies = useShop((state) => state.companies);
  const partsOrders = useShop((state) => state.partsOrders);
  const [kind, setKind] = useState<AreaKind>("both");
  const area = useMemo(() => serviceArea(jobs, companies, partsOrders, kind), [jobs, companies, partsOrders, kind]);
  const [one, many] = KIND_UNIT[kind];

  return (
    <div className="mt-5 grid gap-4">
      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Which customers">
        {KINDS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={kind === option.id}
            onClick={() => setKind(option.id)}
            className={
              kind === option.id
                ? "min-h-11 rounded-sm border border-accent bg-accent text-sm font-medium text-accent-fg"
                : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      <AreaView
        area={area}
        title="Where the work is"
        blurb={`${KIND_NOTE[kind]} Bigger circles are more of them. Each circle is the ZIP area, not the street.`}
        empty="No addresses for this view. A ZIP code on the matching order will show up here."
        tally={(spot) => `${spot.visits} ${spot.visits === 1 ? one : many} · ${spot.customers} ${spot.customers === 1 ? "customer" : "customers"}`}
        score={(spot) => Math.max(spot.visits, spot.customers)}
        totalLabel={(count) => `${count} ${count === 1 ? one : many}`}
      />
    </div>
  );
}

export function CustomerMap() {
  const companies = useShop((state) => state.companies);
  const area = useMemo(() => addressBook(companies), [companies]);
  return (
    <div className="mt-5">
      <AreaView
        area={area}
        title="Address book"
        blurb="Every saved customer, including ones with no invoice yet. Bigger circles mean more customers in that ZIP. Each circle is the ZIP area, not the street."
        empty="No saved customers with a ZIP or state yet. Create a company and it will show up here."
        tally={(spot) => `${spot.customers} ${spot.customers === 1 ? "customer" : "customers"}`}
        score={(spot) => spot.customers}
        totalLabel={(count) => `${count} ${count === 1 ? "customer" : "customers"}`}
      />
    </div>
  );
}

function AreaView({
  area,
  title,
  blurb,
  empty,
  tally,
  score,
  totalLabel,
}: {
  area: Area;
  title: string;
  blurb: string;
  empty: string;
  tally: (spot: ServiceSpot) => string;
  score: (spot: ServiceSpot) => number;
  totalLabel: (count: number) => string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const plotted = area.spots.filter((spot) => spot.lat != null && spot.lng != null);
  const selected = area.spots.find((spot) => spot.id === selectedId) ?? plotted[0] ?? area.spots[0] ?? null;
  const peak = Math.max(1, ...area.spots.map((spot) => score(spot)));
  const total = area.spots.reduce((sum, spot) => sum + score(spot), 0);

  if (area.spots.length === 0) return <p className="text-sm text-muted">{empty}</p>;

  return (
    <div className="grid gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">{title}</h2>
        <p className="mt-1 text-sm text-muted">
          {area.spots.length} {area.spots.length === 1 ? "area" : "areas"} · {totalLabel(total)}. {blurb}
        </p>
        {plotted.length > 0 ? <AreaMap spots={plotted} selectedId={selected?.id ?? null} onSelect={setSelectedId} /> : null}
        {selected ? <SpotDetail spot={selected} /> : null}
        {area.unplaced > 0 ? (
          <p className="mt-3 text-sm text-muted">
            {area.unplaced} {area.unplaced === 1 ? "customer has" : "customers have"} no ZIP or state, so they are not on the map.
          </p>
        ) : null}
      </section>
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">By area</h2>
        <div className="mt-3 grid gap-3">
          {area.spots.map((spot) => {
            const value = score(spot);
            const width = Math.max(value > 0 ? 8 : 0, Math.round((value / peak) * 100));
            const active = selected?.id === spot.id;
            return (
              <button key={spot.id} type="button" className="text-left" onClick={() => setSelectedId(spot.id)}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={active ? "font-medium text-accent" : "font-medium text-ink"}>{spot.label}</span>
                  <span className="text-muted">{tally(spot)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg">
                  <div className="h-full bg-accent" style={{ width: `${width}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SpotDetail({ spot }: { spot: ServiceSpot }) {
  const extra = spot.names.length > 3 ? ` · ${spot.names.length - 3} more` : "";
  return (
    <p className="mt-3 text-sm text-ink">
      <span className="font-medium">{spot.label}</span>
      <span className="text-muted">
        {" "}
        · {spot.names.slice(0, 3).join(", ") || "No name"}
        {extra}
      </span>
    </p>
  );
}

function AreaMap({ spots, selectedId, onSelect }: { spots: ServiceSpot[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const lats = spots.map((spot) => spot.lat ?? 0);
  const lngs = spots.map((spot) => spot.lng ?? 0);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(1.6, (maxLat - minLat) * 1.6);
  const spanLng = Math.max(1.6, (maxLng - minLng) * 1.6);
  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;
  const west = midLng - spanLng / 2;
  const north = midLat + spanLat / 2;
  const project = (lng: number, lat: number) => {
    const x = PAD + ((lng - west) / spanLng) * (WIDTH - PAD * 2);
    const y = PAD + ((north - lat) / spanLat) * (HEIGHT - PAD * 2);
    return [x, y] as const;
  };
  const land = stateRings
    .filter((ring) => ring.some(([lng, lat]) => lng >= west && lng <= west + spanLng && lat <= north && lat >= north - spanLat))
    .map((ring) => ring.map(([lng, lat]) => project(lng, lat).join(",")).join(" "));
  const labels = Object.entries(STATE_POINT)
    .map(([code, [lat, lng]]) => ({ code, ...{ point: project(lng, lat) } }))
    .filter(({ point }) => point[0] > 8 && point[0] < WIDTH - 8 && point[1] > 14 && point[1] < HEIGHT - 8);
  const showLabels = spanLat < 12 && spanLng < 12;
  const peak = Math.max(1, ...spots.map((spot) => Math.max(spot.visits, spot.customers, 1)));
  const located = spots.map((spot) => {
    const [x, y] = project(spot.lng!, spot.lat!);
    const weight = Math.max(spot.visits, spot.customers, 1);
    const radius = 8 + (weight / peak) * 16;
    return { spot, x, y, radius };
  });

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Customer locations on a map" className="mt-4 h-64 w-full rounded-lg bg-[#d5e3ee]">
      {land.map((points, index) => (
        <polygon key={index} points={points} fill="#f7fafc" stroke="#9eb4c4" strokeWidth={1} />
      ))}
      {showLabels
        ? labels.map(({ code, point }) => (
            <text key={code} x={point[0]} y={point[1]} textAnchor="middle" fill="#7d909c" fontSize={11} style={{ pointerEvents: "none" }}>
              {code}
            </text>
          ))
        : null}
      {located.map(({ spot, x, y, radius }) => {
        const active = spot.id === selectedId;
        return (
          <g key={spot.id}>
            <circle cx={x} cy={y} r={Math.max(radius, 14)} fill="transparent" onClick={() => onSelect(spot.id)} />
            <circle
              cx={x}
              cy={y}
              r={radius}
              fill={active ? "var(--color-done)" : "var(--color-accent)"}
              fillOpacity={active ? 0.95 : 0.8}
              stroke="var(--color-surface)"
              strokeWidth={2}
              onClick={() => onSelect(spot.id)}
            />
          </g>
        );
      })}
    </svg>
  );
}
