export const LOGIN_FAILS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export type LoginLockState = {
  failures: number;
  lockedUntil: number | null;
};

export function noteLoginFailure(state: LoginLockState, now: number): LoginLockState & { locked: boolean } {
  if (state.lockedUntil != null && state.lockedUntil > now) {
    return { failures: state.failures, lockedUntil: state.lockedUntil, locked: true };
  }
  const base = state.lockedUntil != null && state.lockedUntil <= now ? 0 : state.failures;
  const failures = base + 1;
  const lockedUntil = failures >= LOGIN_FAILS ? now + LOGIN_LOCK_MS : null;
  return { failures, lockedUntil, locked: lockedUntil != null };
}

export function loginIsLocked(state: LoginLockState, now: number): boolean {
  return state.lockedUntil != null && state.lockedUntil > now;
}
