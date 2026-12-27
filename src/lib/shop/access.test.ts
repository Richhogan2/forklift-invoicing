import assert from "node:assert/strict";
import test from "node:test";
import { passwordError, parseRole, removeAccessError, roleChangeError, roleLabel } from "./access.ts";

const people = [
  { userId: "rich", role: "owner" as const },
  { userId: "alex", role: "dispatcher" as const },
  { userId: "sam", role: "tech" as const },
];

test("administrator is the owner role and keeps every shop right", () => {
  assert.equal(parseRole("owner"), "owner");
  assert.equal(roleLabel("owner"), "Administrator");
  assert.equal(parseRole("nope"), "tech");
});

test("an administrator can give another person the same role", () => {
  assert.equal(roleChangeError("rich", people, "alex", "owner"), null);
  assert.equal(roleChangeError("rich", people, "sam", "dispatcher"), null);
});

test("the last administrator cannot be demoted, removed, or changed by themselves", () => {
  assert.equal(roleChangeError("rich", people, "rich", "tech"), "You can't change your own role.");
  assert.equal(roleChangeError("alex", [{ userId: "rich", role: "owner" }], "rich", "tech"), "The shop needs at least one administrator.");
  assert.equal(removeAccessError("rich", people, "rich"), "You can't remove yourself.");
  assert.equal(removeAccessError("alex", [{ userId: "rich", role: "owner" }], "rich"), "The shop needs at least one administrator.");
});

test("a second administrator can be removed after another one remains", () => {
  const both = [
    { userId: "rich", role: "owner" as const },
    { userId: "alex", role: "owner" as const },
  ];
  assert.equal(removeAccessError("rich", both, "alex"), null);
  assert.equal(roleChangeError("rich", both, "alex", "tech"), null);
});

test("a new password has to be 8 to 128 characters", () => {
  assert.equal(passwordError("short"), "Use at least 8 characters.");
  assert.equal(passwordError("long-enough"), null);
  assert.equal(passwordError("x".repeat(129)), "Use at least 8 characters.");
});
