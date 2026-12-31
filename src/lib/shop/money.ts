export function laborAmount(line: Pick<LaborLine, "hours" | "rate" | "warranty">): number {
  if (line.warranty) return 0;
  return round2(line.hours * line.rate);
}