export type AccessRole = "owner" | "dispatcher" | "tech";

export type AccessPerson = {
  userId: string;
  role: AccessRole;
};

export function parseRole(value: unknown): AccessRole {
  if (value === "owner" || value === "dispatcher") return value;
  return "tech";
}

export function roleLabel(role: AccessRole): string {
  if (role === "owner") return "Administrator";
  if (role === "dispatcher") return "Dispatcher";
  return "Tech";
}

export function passwordError(password: string): string | null {
  if (password.length < 8 || password.length > 128) return "Use at least 8 characters.";
  return null;
}

export function roleChangeError(actorId: string, people: AccessPerson[], targetId: string, next: AccessRole): string | null {
  if (!targetId) return "Choose a person.";
  if (targetId === actorId) return "You can't change your own role.";
  const target = people.find((person) => person.userId === targetId);
  if (!target) return "That person is not in this shop.";
  const owners = people.filter((person) => (person.userId === targetId ? next : person.role) === "owner").length;
  if (owners < 1) return "The shop needs at least one administrator.";
  return null;
}

export function removeAccessError(actorId: string, people: AccessPerson[], targetId: string): string | null {
  if (!targetId) return "Choose a person.";
  if (targetId === actorId) return "You can't remove yourself.";
  const target = people.find((person) => person.userId === targetId);
  if (!target) return "That person is not in this shop.";
  const owners = people.filter((person) => person.role === "owner" && person.userId !== targetId).length;
  if (owners < 1) return "The shop needs at least one administrator.";
  return null;
}
