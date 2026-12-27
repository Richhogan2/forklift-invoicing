let current = "";

export function setActivePrefix(value: string): void {
  current = cleanPrefix(value);
}

export function activePrefix(): string {
  return current;
}

export function cleanPrefix(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function namePrefix(name: string): string {
  const word = name.trim().split(/\s+/)[0] ?? "";
  return cleanPrefix(word);
}

export function personInitials(name: string, email = ""): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return cleanPrefix(`${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`).slice(0, 3);
  if (words.length === 1) return cleanPrefix(words[0] ?? "").slice(0, 2);
  const local = email.split("@")[0] ?? "";
  return cleanPrefix(local).slice(0, 2) || "ME";
}

export function nextShortCode(name: string, email: string, used: string[]): string {
  const taken = new Set(used.map((code) => code.toUpperCase()));
  const base = personInitials(name, email).slice(0, 3);
  if (!taken.has(base)) return base;
  for (let n = 2; n < 100; n += 1) {
    const code = `${base}${n}`.slice(0, 4);
    if (!taken.has(code)) return code;
  }
  return `${base}99`.slice(0, 4);
}

export function lineCode(value: string | null | undefined): string {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
}

