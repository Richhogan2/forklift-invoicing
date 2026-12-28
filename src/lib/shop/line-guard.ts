export function canAttachLine(job: { shopId: string; status: string } | null, shopId: string): boolean {
  return !!job && job.shopId === shopId && (job.status === "new" || job.status === "pending");
}

export type WriteResult = { ok: true } | { ok: false; conflict: string };

export function unchangedWriteConflict(found: { status: string; started: boolean } | null, what: "labor" | "part" | "line"): string {
  if (!found) return "That work order is no longer on the shop.";
  if (found.status === "void") return "This work order is void.";
  if (found.status === "completed") {
    if (what === "labor") return "This work order was closed before the labor synced.";
    if (what === "part") return "This work order was closed before the parts synced.";
    return "This work order was closed before the line synced.";
  }
  if (!found.started) return "The work order has not been started on the shop yet.";
  if (what === "labor") return "That labor line is not on the shop.";
  if (what === "part") return "That part line is not on the shop.";
  return "That line is not on the shop.";
}
