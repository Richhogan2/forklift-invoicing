type Entry = { secret: string; token: string | null; expires: number };

const globalBridge = globalThis as typeof globalThis & {
  __bayAuthBridge?: Map<string, Entry>;
};

function map(): Map<string, Entry> {
  globalBridge.__bayAuthBridge ??= new Map();
  return globalBridge.__bayAuthBridge;
}

function validId(id: string): boolean {
  return /^[a-f0-9]{32}$/.test(id);
}

function hex(bytes: number): string {
  const buffer = crypto.getRandomValues(new Uint8Array(bytes));
  return [...buffer].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Start a sign-in on this browser. The secret stays in an httpOnly cookie. */
export function beginAuthBridge(): { id: string; secret: string } {
  const id = hex(16);
  const secret = hex(32);
  map().set(id, { secret, token: null, expires: Date.now() + 3 * 60 * 1000 });
  return { id, secret };
}

/** Store the session only when the browser that started sign-in calls back. */
export function saveAuthBridge(id: string, token: string, secret: string): boolean {
  if (!validId(id) || !token || !secret) return false;
  const entry = map().get(id);
  if (!entry || entry.secret !== secret) return false;
  if (entry.expires < Date.now()) {
    map().delete(id);
    return false;
  }
  entry.token = token;
  return true;
}

/** One-time read. The cookie secret must match, so a forwarded link is not enough. */
export function takeAuthBridge(id: string, secret: string): string | null {
  if (!validId(id) || !secret) return null;
  const entry = map().get(id);
  if (!entry || entry.secret !== secret) return null;
  map().delete(id);
  if (entry.expires < Date.now()) return null;
  return entry.token;
}
