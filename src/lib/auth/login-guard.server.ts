import { getSql } from "@/lib/db";
import { loginIsLocked, noteLoginFailure, type LoginLockState } from "@/lib/auth/login-lock";

const LOCK_MESSAGE = "Too many tries. Wait 15 minutes and try again.";

function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim() ?? "";
  if (isIp(real)) return real.slice(0, 80);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (isIp(forwarded)) return forwarded.slice(0, 80);
  return "local";
}

function isIp(value: string): boolean {
  if (!value || value.length > 80) return false;
  return /^[0-9a-fA-F:.]+$/.test(value);
}

async function readLock(ip: string): Promise<LoginLockState> {
  const sql = await getSql();
  await sql`
    create table if not exists login_attempts (
      ip text primary key,
      failures integer not null default 0,
      locked_until timestamptz
    )
  `;
  const rows = await sql<{ failures: unknown; locked_until: unknown }>`
    select failures, locked_until from login_attempts where ip = ${ip}
  `;
  const row = rows[0];
  const lockedUntil = row?.locked_until ? new Date(String(row.locked_until)).getTime() : null;
  return {
    failures: Number(row?.failures ?? 0) || 0,
    lockedUntil: lockedUntil != null && Number.isNaN(lockedUntil) ? null : lockedUntil,
  };
}

export async function rejectIfLoginLocked(request: Request): Promise<Response | null> {
  const state = await readLock(clientIp(request));
  if (!loginIsLocked(state, Date.now())) return null;
  return Response.json({ message: LOCK_MESSAGE }, { status: 429 });
}

export async function recordLoginFailure(request: Request): Promise<void> {
  const ip = clientIp(request);
  const next = noteLoginFailure(await readLock(ip), Date.now());
  const until = next.lockedUntil == null ? null : new Date(next.lockedUntil).toISOString();
  const sql = await getSql();
  await sql`
    insert into login_attempts (ip, failures, locked_until)
    values (${ip}, ${next.failures}, ${until}::timestamptz)
    on conflict (ip) do update set failures = ${next.failures}, locked_until = ${until}::timestamptz
  `;
}

export async function clearLoginFailure(request: Request): Promise<void> {
  const sql = await getSql();
  await sql`delete from login_attempts where ip = ${clientIp(request)}`;
}
