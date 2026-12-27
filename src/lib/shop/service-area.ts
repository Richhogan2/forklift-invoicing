import type { Company, Job, PartsOrder } from "./types.ts";
import { zip3Point } from "./zip3.ts";

export type AreaKind = "invoices" | "parts" | "both";

export type ServiceSpot = {
  id: string;
  zip: string;
  state: string;
  label: string;
  customers: number;
  visits: number;
  names: string[];
  lat: number | null;
  lng: number | null;
};

export type ServiceArea = {
  spots: ServiceSpot[];
  unplaced: number;
};

export const STATE_POINT: Record<string, [number, number]> = {
  AL: [32.8, -86.8],
  AK: [64.2, -152.5],
  AZ: [34.3, -111.7],
  AR: [34.8, -92.2],
  CA: [37.2, -119.5],
  CO: [39.0, -105.5],
  CT: [41.6, -72.7],
  DE: [39.0, -75.5],
  DC: [38.9, -77.0],
  FL: [28.6, -82.4],
  GA: [32.7, -83.4],
  HI: [20.6, -157.5],
  ID: [44.4, -114.6],
  IL: [40.0, -89.2],
  IN: [39.9, -86.3],
  IA: [42.0, -93.5],
  KS: [38.5, -98.3],
  KY: [37.5, -85.3],
  LA: [31.0, -92.0],
  ME: [45.4, -69.2],
  MD: [39.0, -76.7],
  MA: [42.3, -71.8],
  MI: [44.3, -85.4],
  MN: [46.3, -94.3],
  MS: [32.7, -89.7],
  MO: [38.4, -92.5],
  MT: [47.0, -109.6],
  NE: [41.5, -99.8],
  NV: [39.3, -116.6],
  NH: [43.7, -71.6],
  NJ: [40.1, -74.5],
  NM: [34.4, -106.1],
  NY: [42.9, -75.5],
  NC: [35.6, -79.4],
  ND: [47.4, -100.5],
  OH: [40.3, -82.8],
  OK: [35.6, -97.5],
  OR: [43.9, -120.6],
  PA: [40.9, -77.8],
  RI: [41.7, -71.6],
  SC: [33.9, -80.9],
  SD: [44.4, -100.2],
  TN: [35.8, -86.3],
  TX: [31.5, -99.3],
  UT: [39.3, -111.7],
  VT: [44.1, -72.7],
  VA: [37.5, -78.8],
  WA: [47.4, -120.5],
  WV: [38.6, -80.6],
  WI: [44.6, -89.8],
  WY: [43.0, -107.6],
};

const STATE_NAME: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
};

const NAME_TO_CODE = new Map(Object.entries(STATE_NAME).map(([code, name]) => [name.toLowerCase(), code]));

function stateCode(value: string): string {
  const raw = value.trim().toLowerCase().replace(/[.]/g, "");
  if (!raw) return "";
  const fromName = NAME_TO_CODE.get(raw);
  if (fromName) return fromName;
  const compact = raw.replace(/[^a-z]/g, "");
  const compactName = NAME_TO_CODE.get(compact);
  if (compactName) return compactName;
  const code = compact.toUpperCase();
  if (code.length === 2 && STATE_POINT[code]) return code;
  return "";
}

function locate(zip: string, state: string): { lat: number; lng: number } | null {
  const base = zip ? zip3Point(zip) : null;
  if (base) {
    const tail = Number(zip.slice(3, 5));
    const shift = Number.isFinite(tail) ? tail : 0;
    return {
      lat: Math.round((base[0] + ((shift % 10) - 4.5) * 0.012) * 1000) / 1000,
      lng: Math.round((base[1] + (Math.floor(shift / 10) - 4.5) * 0.012) * 1000) / 1000,
    };
  }
  const point = STATE_POINT[state];
  return point ? { lat: point[0], lng: point[1] } : null;
}

type Bucket = { zip: string; state: string; visits: number; names: Set<string> };

function bucketKey(zip: string, state: string): string {
  return zip ? zip : `state:${state}`;
}

function finish(buckets: Map<string, Bucket>, unplaced: number): ServiceArea {
  const spots = [...buckets.values()].map((bucket) => {
    const point = locate(bucket.zip, bucket.state);
    const names = [...bucket.names].sort((a, b) => a.localeCompare(b));
    return {
      id: bucketKey(bucket.zip, bucket.state),
      zip: bucket.zip,
      state: bucket.state,
      label: bucket.zip ? [bucket.zip, bucket.state].filter(Boolean).join(" · ") : STATE_NAME[bucket.state] || bucket.state || "Unknown",
      customers: names.length,
      visits: bucket.visits,
      names,
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
    };
  });
  spots.sort((a, b) => b.visits - a.visits || b.customers - a.customers || a.label.localeCompare(b.label));
  return { spots, unplaced };
}

export function serviceArea(jobs: Job[], companies: Company[], partsOrders: PartsOrder[], kind: AreaKind = "both"): ServiceArea {
  const saved = new Map(companies.map((company) => [company.name.trim().toLowerCase(), company]));
  const buckets = new Map<string, Bucket>();
  const placed = new Set<string>();
  const seen = new Set<string>();

  const ensure = (zip: string, state: string) => {
    const id = bucketKey(zip, state);
    const existing = buckets.get(id);
    if (existing) return existing;
    const created: Bucket = { zip, state, visits: 0, names: new Set() };
    buckets.set(id, created);
    return created;
  };

  const placeFor = (name: string, street: string, state: string, zip: string) => {
    const ownZip = zip.replace(/\D/g, "").slice(0, 5);
    const ownState = stateCode(state);
    if (ownZip.length === 5 || ownState) return { zip: ownZip.length === 5 ? ownZip : "", state: ownState };
    const company = saved.get(name.trim().toLowerCase());
    if (!company) return null;
    const savedZip = company.zip.replace(/\D/g, "").slice(0, 5);
    const savedState = stateCode(company.state);
    if (savedZip.length === 5 || savedState) return { zip: savedZip.length === 5 ? savedZip : "", state: savedState };
    if (!street.trim() && !company.street.trim()) return null;
    return null;
  };

  const addVisit = (name: string, street: string, state: string, zip: string) => {
    const who = name.trim() || "Customer";
    const key = who.toLowerCase();
    seen.add(key);
    const place = placeFor(who, street, state, zip);
    if (!place) return;
    placed.add(key);
    const bucket = ensure(place.zip, place.state);
    bucket.visits += 1;
    bucket.names.add(who);
  };

  if (kind !== "parts") {
    for (const job of jobs) addVisit(job.company.trim() || job.customerName, job.street, job.state, job.zip);
  }
  if (kind !== "invoices") {
    for (const order of partsOrders) addVisit(order.companyName || order.contactName, order.street, order.state, order.zip);
  }

  return finish(buckets, [...seen].filter((name) => !placed.has(name)).length);
}

/** Every saved company, including ones with no invoice or parts order yet. */
export function addressBook(companies: Company[]): ServiceArea {
  const buckets = new Map<string, Bucket>();
  const seen = new Set<string>();
  let unplaced = 0;

  for (const company of companies) {
    const name = company.name.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const zip = company.zip.replace(/\D/g, "").slice(0, 5);
    const state = stateCode(company.state);
    if (zip.length !== 5 && !state) {
      unplaced += 1;
      continue;
    }
    const placeZip = zip.length === 5 ? zip : "";
    const id = bucketKey(placeZip, state);
    const bucket = buckets.get(id) ?? { zip: placeZip, state, visits: 0, names: new Set<string>() };
    bucket.visits += 1;
    bucket.names.add(name);
    buckets.set(id, bucket);
  }

  return finish(buckets, unplaced);
}
