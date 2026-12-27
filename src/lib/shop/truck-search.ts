import type { Job, PartsOrder } from "./types.ts";

export type TruckSearchBy = "make" | "model" | "serial";

export const TRUCK_SEARCH_OPTIONS: { id: TruckSearchBy; label: string }[] = [
  { id: "make", label: "Make" },
  { id: "model", label: "Model" },
  { id: "serial", label: "Serial" },
];

export type TruckListItem = {
  key: string;
  make: string;
  model: string;
  serial: string;
  jobs: Job[];
  partsOrders: PartsOrder[];
};

function newest<T extends { createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function truckKey(make: string, model: string, serial: string) {
  return `${make.toLowerCase()}|${model.toLowerCase()}|${serial.toLowerCase()}`;
}

export function truckList(jobs: Job[], partsOrders: PartsOrder[]): TruckListItem[] {
  const grouped = new Map<string, TruckListItem>();
  const add = (make: string, model: string, serial: string) => {
    const cleanMake = make.trim();
    const cleanModel = model.trim();
    const cleanSerial = serial.trim();
    if (!cleanMake && !cleanModel && !cleanSerial) return null;
    const key = truckKey(cleanMake, cleanModel, cleanSerial);
    const row = grouped.get(key) ?? {
      key,
      make: cleanMake,
      model: cleanModel,
      serial: cleanSerial,
      jobs: [],
      partsOrders: [],
    };
    grouped.set(key, row);
    return row;
  };
  for (const job of jobs) {
    add(job.truckMake ?? "", job.truckModel ?? "", job.truckSerial ?? "")?.jobs.push(job);
  }
  for (const order of partsOrders) {
    add(order.truckMake, order.truckModel, order.truckSerial)?.partsOrders.push(order);
  }
  return [...grouped.values()].sort((a, b) =>
    `${a.make} ${a.model} ${a.serial}`.localeCompare(`${b.make} ${b.model} ${b.serial}`),
  );
}

export function filterTrucks(trucks: TruckListItem[], by: TruckSearchBy, query: string): TruckListItem[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return trucks;
  return trucks.filter((truck) => {
    const value = by === "make" ? truck.make : by === "model" ? truck.model : truck.serial;
    return value.toLowerCase().includes(typed);
  });
}

function firstFilled(values: string[]) {
  return values.map((value) => value.trim()).find(Boolean) ?? "";
}

export function truckDetails(truck: TruckListItem) {
  const jobs = newest(truck.jobs);
  const partsOrders = newest(truck.partsOrders);
  const companies = [
    ...new Set(
      [...jobs.map((job) => job.company ?? ""), ...partsOrders.map((order) => order.companyName)]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ];
  return {
    jobs,
    partsOrders,
    companies,
    subId: firstFilled([...jobs.map((job) => job.truckSubId), ...partsOrders.map((order) => order.truckSubId)]),
    mast: firstFilled([...jobs.map((job) => job.truckMast), ...partsOrders.map((order) => order.truckMast)]),
    engineMake: firstFilled([
      ...jobs.map((job) => job.truckEngineMake),
      ...partsOrders.map((order) => order.truckEngineMake),
    ]),
    engineSize: firstFilled([
      ...jobs.map((job) => job.truckEngineSize),
      ...partsOrders.map((order) => order.truckEngineSize),
    ]),
  };
}
