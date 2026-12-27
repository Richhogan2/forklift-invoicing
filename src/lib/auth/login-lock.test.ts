import assert from "node:assert/strict";
import test from "node:test";
import { LOGIN_FAILS, LOGIN_LOCK_MS, loginIsLocked, noteLoginFailure } from "./login-lock.ts";

test("five wrong sign-ins lock the address for 15 minutes", () => {
  const now = 1_000_000;
  let state = { failures: 0, lockedUntil: null as number | null };
  for (let i = 0; i < LOGIN_FAILS - 1; i += 1) {
    const next = noteLoginFailure(state, now);
    assert.equal(next.locked, false);
    state = next;
  }
  const locked = noteLoginFailure(state, now);
  assert.equal(locked.locked, true);
  assert.equal(locked.lockedUntil, now + LOGIN_LOCK_MS);
  assert.equal(loginIsLocked(locked, now + 1000), true);
  const during = noteLoginFailure(locked, now + 1000);
  assert.equal(during.failures, locked.failures);
  assert.equal(loginIsLocked(locked, now + LOGIN_LOCK_MS + 1), false);
  const after = noteLoginFailure(locked, now + LOGIN_LOCK_MS + 1);
  assert.equal(after.failures, 1);
  assert.equal(after.locked, false);
});
