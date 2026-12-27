import type { ShopRole } from "@/lib/shop/api";
import type { Job, PurchaseOrder, ShopSettings } from "@/lib/shop/types";
import { enqueueOp, type QueuedOp, type SyncConflict } from "@/lib/shop/offline";

export type OfflineCache = {
  userId: string;
  shopId: string;
  role: ShopRole;
  settings: ShopSettings;
  jobs: Job[];
  purchaseOrders: PurchaseOrder[];
};

type Memory = { queue: QueuedOp[]; conflicts: SyncConflict[]; cache: OfflineCache | null; counts: Record<string, { job: number; po: number }> };
const memory: Memory = { queue: [], conflicts: [], cache: null, counts: {} };

function db(): Promise<IDBDatabase> | null {
  if (typeof indexedDB === "undefined") return null;
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("service-desk", 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("queue")) database.createObjectStore("queue", { keyPath: "id" });
      if (!database.objectStoreNames.contains("conflicts")) database.createObjectStore("conflicts", { keyPath: "id" });
      if (!database.objectStoreNames.contains("cache")) database.createObjectStore("cache");
      if (!database.objectStoreNames.contains("counters")) database.createObjectStore("counters");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function rows<T>(store: "queue" | "conflicts"): Promise<T[]> {
  const database = await db();
  if (!database) return (store === "queue" ? memory.queue : memory.conflicts) as unknown as T[];
  return new Promise((resolve, reject) => {
    const tx = database.transaction(store, "readonly");
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error);
  });
}

async function replace<T extends { id: string }>(store: "queue" | "conflicts", items: T[]): Promise<void> {
  if (store === "queue") memory.queue = items as unknown as QueuedOp[];
  else memory.conflicts = items as unknown as SyncConflict[];
  const database = await db();
  if (!database) return;
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(store, "readwrite");
    const objectStore = tx.objectStore(store);
    objectStore.clear();
    for (const item of items) objectStore.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function readQueue(): Promise<QueuedOp[]> {
  return rows<QueuedOp>("queue");
}

export async function writeQueue(queue: QueuedOp[]): Promise<void> {
  await replace("queue", queue);
}

export async function addOp(op: QueuedOp): Promise<QueuedOp[]> {
  const next = enqueueOp(await readQueue(), op);
  await writeQueue(next);
  return next;
}

export async function readConflicts(): Promise<SyncConflict[]> {
  return rows<SyncConflict>("conflicts");
}

export async function writeConflicts(conflicts: SyncConflict[]): Promise<void> {
  await replace("conflicts", conflicts);
}

export async function readCache(): Promise<OfflineCache | null> {
  const database = await db();
  if (!database) return memory.cache;
  return new Promise((resolve, reject) => {
    const request = database.transaction("cache", "readonly").objectStore("cache").get("board");
    request.onsuccess = () => resolve((request.result as OfflineCache | undefined) ?? memory.cache);
    request.onerror = () => reject(request.error);
  });
}

export async function takeLocalNumber(userId: string, shopId: string, kind: "job" | "po"): Promise<number> {
  const key = `${userId}:${shopId}`;
  const database = await db();
  const current = database
    ? await new Promise<Record<string, { job: number; po: number }>>((resolve, reject) => {
        const request = database.transaction("counters", "readonly").objectStore("counters").get("counts");
        request.onsuccess = () => resolve((request.result as Record<string, { job: number; po: number }> | undefined) ?? memory.counts);
        request.onerror = () => reject(request.error);
      })
    : memory.counts;
  const row = current[key] ?? { job: 1, po: 1 };
  const number = row[kind];
  const next = { ...current, [key]: { ...row, [kind]: number + 1 } };
  memory.counts = next;
  if (database) {
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("counters", "readwrite");
      tx.objectStore("counters").put(next, "counts");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return number;
}

export async function writeCache(cache: OfflineCache): Promise<void> {
  memory.cache = cache;
  const database = await db();
  if (!database) return;
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction("cache", "readwrite");
    tx.objectStore("cache").put(cache, "board");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
