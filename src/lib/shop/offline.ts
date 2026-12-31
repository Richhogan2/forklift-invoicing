import type { DecisionReport, Job, LaborLine, PartLine, PurchaseOrder } from "@/lib/shop/types";
import { unpricedPartCount } from "./books.ts";
import { activePrefix } from "./prefix.ts";

export type SyncConflict = {
  id: string;
  opId: string;
  jobId: string;
  userId?: string;
  field: "notes" | "labor" | "part" | "signature";
  message: string;
  canKeep: boolean;
  reported?: boolean;
};

export type QueuedOp = {
  id: string;
  jobId: string;
  userId?: string;
  force?: boolean;
  /** True while this exact payload is being uploaded. Newer edits must not fold into it. */
  sending?: boolean;
} & (
  | { kind: "start"; lineId: string }
  | { kind: "labor-add"; lineId: string }
  | { kind: "labor-save"; lineId: string; line: LaborLine; base: LaborLine | null }
  | { kind: "labor-remove"; lineId: string; base: LaborLine | null }
  | { kind: "part-add"; lineId: string }
  | { kind: "part-save"; lineId: string; line: PartLine; base: PartLine | null }
  | { kind: "part-remove"; lineId: string; base: PartLine | null }
  | { kind: "notes"; workNotes: string; base: string }
  | { kind: "signature"; signature: string; signerName: string }
  | { kind: "job-create"; job: Job }
  | { kind: "po-create"; po: PurchaseOrder }
);

export type SyncStep = { type: "run" } | { type: "drop" } | { type: "wait" } | { type: "conflict"; message: string; canKeep: boolean };

export function isOfflineError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const text = error instanceof Error ? error.message : String(error ?? "");
  return /failed to fetch|network|load failed|offline|timeout|aborted/i.test(text);
}

export function browserOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

function sameLabor(a: LaborLine, b: LaborLine): boolean {
  return a.description === b.description && a.hours === b.hours && a.rate === b.rate;
}

function samePart(a: PartLine, b: PartLine): boolean {
  return (
    a.partNumber === b.partNumber &&
    a.description === b.description &&
    a.qty === b.qty &&
    a.price === b.price &&
    (a.noCharge === true) === (b.noCharge === true) &&
    (a.taxable !== false) === (b.taxable !== false)
  );
}

function grew(shop: string, phone: string): boolean {
  return shop.trim().length > 0 && phone.length > shop.length && phone.startsWith(shop);
}

/** The shop text is an earlier keystroke of this phone's line, not a second person. */
function laborIsOwnDraft(shop: LaborLine, phone: LaborLine): boolean {
  return grew(shop.description, phone.description);
}

function partIsOwnDraft(shop: PartLine, phone: PartLine): boolean {
  const descOk = phone.description.startsWith(shop.description);
  const numOk = phone.partNumber.startsWith(shop.partNumber);
  if (!descOk || !numOk) return false;
  return grew(shop.description, phone.description) || grew(shop.partNumber, phone.partNumber);
}

export function sameQueuedPayload(a: QueuedOp, b: QueuedOp): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "notes" && b.kind === "notes") return a.workNotes === b.workNotes;
  if (a.kind === "labor-save" && b.kind === "labor-save") return sameLabor(a.line, b.line);
  if (a.kind === "part-save" && b.kind === "part-save") return samePart(a.line, b.line);
  if (a.kind === "signature" && b.kind === "signature") return a.signature === b.signature && a.signerName === b.signerName;
  return true;
}

export function queueAfterSend(queue: QueuedOp[], sent: QueuedOp): QueuedOp[] {
  const latest = queue.find((item) => item.id === sent.id);
  if (!latest) return queue;
  if (!sameQueuedPayload(latest, sent)) return queue.map((item) => (item.id === sent.id ? { ...latest, sending: false } : item));
  return queue.filter((item) => item.id !== sent.id);
}

function rebase(item: QueuedOp, sent: QueuedOp): QueuedOp {
  if (sent.kind === "labor-save" && item.kind === "labor-save" && item.lineId === sent.lineId && !sameLabor(item.line, sent.line)) {
    return { ...item, base: sent.line };
  }
  if (sent.kind === "part-save" && item.kind === "part-save" && item.lineId === sent.lineId && !samePart(item.line, sent.line)) {
    return { ...item, base: sent.line };
  }
  if (sent.kind === "notes" && item.kind === "notes" && item.jobId === sent.jobId && item.workNotes !== sent.workNotes) {
    return { ...item, base: sent.workNotes };
  }
  return item;
}

/** After a line lands on the shop, later keystrokes must compare against that copy, not the original. */
export function settleSent(queue: QueuedOp[], sent: QueuedOp): QueuedOp[] {
  return queueAfterSend(queue.map((item) => rebase(item, sent)), sent);
}

export function releaseSend(queue: QueuedOp[], id: string): QueuedOp[] {
  return queue.map((item) => (item.id === id && item.sending ? { ...item, sending: false } : item));
}

export function enqueueOp(queue: QueuedOp[], op: QueuedOp): QueuedOp[] {
  if (op.kind === "notes") {
    const prev = queue.find((item) => item.kind === "notes" && item.jobId === op.jobId && !item.sending);
    if (prev && prev.kind === "notes") {
      return queue.map((item) => (item === prev ? { ...prev, workNotes: op.workNotes } : item));
    }
  }
  if (op.kind === "labor-save") {
    const prev = queue.find((item) => item.kind === "labor-save" && item.lineId === op.lineId && !item.sending);
    if (prev && prev.kind === "labor-save") {
      return queue.map((item) => (item === prev ? { ...prev, line: op.line } : item));
    }
  }
  if (op.kind === "part-save") {
    const prev = queue.find((item) => item.kind === "part-save" && item.lineId === op.lineId && !item.sending);
    if (prev && prev.kind === "part-save") {
      return queue.map((item) => (item === prev ? { ...prev, line: op.line } : item));
    }
  }
  if (op.kind === "labor-remove" || op.kind === "part-remove") {
    const addKind = op.kind === "labor-remove" ? "labor-add" : "part-add";
    const saveKind = op.kind === "labor-remove" ? "labor-save" : "part-save";
    const add = queue.find((item) => item.kind === addKind && item.lineId === op.lineId);
    if (add && !add.sending) {
      return queue.filter((item) => !(item.kind === addKind && item.lineId === op.lineId) && !(item.kind === saveKind && item.lineId === op.lineId));
    }
    if (add?.sending) {
      const rest = queue.filter((item) => !(item.kind === saveKind && item.lineId === op.lineId && !item.sending));
      if (rest.some((item) => item.kind === op.kind && item.lineId === op.lineId)) return rest;
      return [...rest, op];
    }
    if (queue.some((item) => item.kind === op.kind && item.lineId === op.lineId)) return queue;
  }
  if (op.kind === "signature") {
    const prev = queue.find((item) => item.kind === "signature" && item.jobId === op.jobId && !item.sending);
    if (prev) return queue.map((item) => (item.id === prev.id ? { ...op, id: prev.id, force: prev.force, sending: false } : item));
  }
  if (op.kind === "job-create" && queue.some((item) => item.kind === "job-create" && item.job.id === op.job.id)) return queue;
  if (op.kind === "po-create" && queue.some((item) => item.kind === "po-create" && item.po.id === op.po.id)) return queue;
  if (op.kind === "start" && queue.some((item) => item.kind === "start" && item.jobId === op.jobId)) return queue;
  if ((op.kind === "labor-add" || op.kind === "part-add") && queue.some((item) => item.kind === op.kind && item.lineId === op.lineId)) {
    return queue;
  }
  return [...queue, op];
}

export function decide(op: QueuedOp, job: Job | undefined, queue: QueuedOp[]): SyncStep {
  if (op.kind === "job-create") return job ? { type: "drop" } : { type: "run" };
  if (op.kind === "po-create") {
    if (!op.po.jobId) return { type: "run" };
    if (job) return { type: "run" };
    if (queue.some((item) => item.kind === "job-create" && item.job.id === op.po.jobId)) return { type: "wait" };
    return { type: "conflict", canKeep: false, message: "The work order for this purchase order is not on the shop." };
  }
  if (!job) return { type: "conflict", canKeep: false, message: "That work order is no longer on the shop." };
  const later = queue.filter((item) => item.id !== op.id);
  if (op.kind === "start") {
    if (job.labor.some((line) => line.id === op.lineId)) return { type: "drop" };
    if (job.status === "completed") return { type: "conflict", canKeep: false, message: "This work order was closed before it could start." };
    return { type: "run" };
  }
  if (op.kind === "labor-add" || op.kind === "part-add") {
    const lines = op.kind === "labor-add" ? job.labor : job.parts;
    if (lines.some((line) => line.id === op.lineId)) return { type: "drop" };
    if (job.status === "completed") return { type: "conflict", canKeep: false, message: "This work order was closed before the line synced." };
    if (!job.startedAt && later.some((item) => item.kind === "start" && item.jobId === op.jobId)) return { type: "wait" };
    if (!job.startedAt) return { type: "conflict", canKeep: false, message: "The work order has not been started on the shop yet." };
    return { type: "run" };
  }
  if (op.kind === "labor-save" || op.kind === "labor-remove") {
    if (job.status === "completed") return { type: "conflict", canKeep: false, message: "This work order was closed before the labor synced." };
    const line = job.labor.find((item) => item.id === op.lineId);
    if (!line) {
      if (later.some((item) => item.kind === "labor-add" && item.lineId === op.lineId)) return { type: "wait" };
      if (op.kind === "labor-remove") return { type: "drop" };
      return { type: "conflict", canKeep: false, message: "That labor line is not on the shop." };
    }
    if (op.kind === "labor-remove") {
      if (op.force || !op.base || sameLabor(line, op.base)) return { type: "run" };
      return { type: "conflict", canKeep: true, message: "Labor was changed on another phone. Review it before replacing it." };
    }
    if (sameLabor(line, op.line)) return { type: "drop" };
    if (op.force || !op.base || sameLabor(line, op.base) || laborIsOwnDraft(line, op.line)) return { type: "run" };
    return { type: "conflict", canKeep: true, message: "Labor was changed on another phone. Your copy is still on this phone." };
  }
  if (op.kind === "part-save" || op.kind === "part-remove") {
    if (job.status === "completed") return { type: "conflict", canKeep: false, message: "This work order was closed before the parts synced." };
    const line = job.parts.find((item) => item.id === op.lineId);
    if (!line) {
      if (later.some((item) => item.kind === "part-add" && item.lineId === op.lineId)) return { type: "wait" };
      if (op.kind === "part-remove") return { type: "drop" };
      return { type: "conflict", canKeep: false, message: "That part line is not on the shop." };
    }
    if (op.kind === "part-remove") {
      if (op.force || !op.base || samePart(line, op.base)) return { type: "run" };
      return { type: "conflict", canKeep: true, message: "A part was changed on another phone. Review it before replacing it." };
    }
    if (samePart(line, op.line)) return { type: "drop" };
    if (op.force || !op.base || samePart(line, op.base) || partIsOwnDraft(line, op.line)) return { type: "run" };
    return { type: "conflict", canKeep: true, message: "A part was changed on another phone. Your copy is still on this phone." };
  }
  if (op.kind === "notes") {
    if (job.status === "completed") return { type: "conflict", canKeep: false, message: "This work order was closed before the notes synced." };
    if (job.workNotes === op.workNotes) return { type: "drop" };
    if (op.force || job.workNotes === op.base || grew(job.workNotes, op.workNotes)) return { type: "run" };
    return { type: "conflict", canKeep: true, message: "Notes were changed on another phone. Your notes are still on this phone." };
  }
  if (op.kind === "signature") {
    const signedBy = job.signerName.trim();
    if (signedBy && signedBy !== op.signerName.trim()) {
      return { type: "conflict", canKeep: false, message: `Already signed by ${signedBy}. Your signature is still on this phone.` };
    }
    if (job.status === "completed" || (job.signature && signedBy === op.signerName.trim())) return { type: "drop" };
    if (!job.startedAt) {
      if (later.some((item) => item.kind === "start" && item.jobId === op.jobId)) return { type: "wait" };
      return { type: "conflict", canKeep: false, message: "Start the work order before the signature can sync." };
    }
    return { type: "run" };
  }
  return { type: "conflict", canKeep: false, message: "That change could not be synced." };
}

function overlay(server: Job, local: Job, ops: QueuedOp[]): Job {
  let job = server;
  if (ops.some((op) => op.kind === "notes")) job = { ...job, workNotes: local.workNotes };
  if (ops.some((op) => op.kind === "start" || op.kind.startsWith("labor"))) {
    job = { ...job, labor: local.labor, startedAt: local.startedAt ?? job.startedAt, status: job.status === "completed" ? job.status : local.status };
  }
  if (ops.some((op) => op.kind.startsWith("part"))) job = { ...job, parts: local.parts };
  if (ops.some((op) => op.kind === "signature")) {
    const parts = ops.some((op) => op.kind.startsWith("part")) ? local.parts : job.parts;
    const waiting = (job.status === "new" || job.status === "pending") && unpricedPartCount(parts) > 0;
    job = {
      ...job,
      status: waiting ? "pending" : "completed",
      signature: local.signature,
      signerName: local.signerName,
      signedAt: local.signedAt,
      completedAt: waiting ? null : local.completedAt ?? job.completedAt,
    };
  }
  return job;
}

export function mergeJobs(serverJobs: Job[], localJobs: Job[], queue: QueuedOp[]): Job[] {
  const local = new Map(localJobs.map((job) => [job.id, job]));
  const seen = new Set<string>();
  const merged = serverJobs.map((server) => {
    seen.add(server.id);
    const ops = queue.filter((op) => op.jobId === server.id);
    const mine = local.get(server.id);
    return ops.length > 0 && mine ? overlay(server, mine, ops) : server;
  });
  for (const op of queue) {
    if (seen.has(op.jobId)) continue;
    const mine = local.get(op.jobId);
    if (!mine) continue;
    seen.add(op.jobId);
    merged.unshift(mine);
  }
  return merged;
}

function clip(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 280 ? `${text.slice(0, 277)}...` : text;
}

function labeled(number: number, initials: string, po = false): string {
  const who = initials.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  if (who) return `${who}-${number}`;
  const prefix = activePrefix();
  if (po) return prefix ? `${prefix}${number}` : `PO-${number}`;
  return prefix ? `${prefix}-${number}` : `INV-${number}`;
}

function moneyBit(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

export function decisionView(op: QueuedOp, job: Job | undefined, message: string, canKeep: boolean): DecisionReport {
  const doc = op.kind === "job-create" ? op.job : job;
  const docId = doc?.id || op.jobId;
  const docLabel = doc ? labeled(doc.number, doc.creatorInitials) : "Work order";
  const base = {
    opId: op.id,
    docKind: "job" as const,
    docId,
    docLabel,
    summary: message,
    allowPhone: canKeep,
    payload: "",
  };
  if (op.kind === "notes") {
    return {
      ...base,
      place: "Work performed",
      phoneText: clip(op.workNotes) || "Empty",
      shopText: clip(job?.workNotes ?? "") || "Empty",
      payload: JSON.stringify({ kind: "notes", jobId: op.jobId, workNotes: op.workNotes }),
    };
  }
  if (op.kind === "labor-save" || op.kind === "labor-remove") {
    const shopLine = job?.labor.find((line) => line.id === op.lineId);
    const phoneLine = op.kind === "labor-save" ? op.line : op.base;
    const lineText = (line: LaborLine | null | undefined) =>
      line ? clip(`${line.description || "Labor"} · ${line.hours} hr · $${moneyBit(line.rate)}${line.addedBy ? ` · ${line.addedBy}` : ""}`) : "Not on the shop";
    return {
      ...base,
      place: "Labor",
      phoneText: op.kind === "labor-remove" ? "Remove this labor line" : lineText(phoneLine),
      shopText: lineText(shopLine),
      payload: JSON.stringify(
        op.kind === "labor-save"
          ? { kind: "labor-save", jobId: op.jobId, line: op.line }
          : { kind: "labor-remove", jobId: op.jobId, lineId: op.lineId },
      ),
    };
  }
  if (op.kind === "part-save" || op.kind === "part-remove") {
    const shopLine = job?.parts.find((line) => line.id === op.lineId);
    const phoneLine = op.kind === "part-save" ? op.line : op.base;
    const lineText = (line: PartLine | null | undefined) => {
      if (!line) return "Not on the shop";
      const who = line.addedBy ? ` · ${line.addedBy}` : "";
      if (line.noCharge) return clip(`${line.partNumber} ${line.description} · ${line.qty} · No charge${who}`.trim());
      return clip(`${line.partNumber} ${line.description} · ${line.qty} × $${moneyBit(line.price)}${who}`.trim());
    };
    return {
      ...base,
      place: "Parts",
      phoneText: op.kind === "part-remove" ? "Remove this part" : lineText(phoneLine),
      shopText: lineText(shopLine),
      payload: JSON.stringify(
        op.kind === "part-save"
          ? { kind: "part-save", jobId: op.jobId, line: op.line }
          : { kind: "part-remove", jobId: op.jobId, lineId: op.lineId },
      ),
    };
  }
  if (op.kind === "signature") {
    return {
      ...base,
      place: "Signature",
      phoneText: clip(op.signerName) || "Signed on this phone",
      shopText: clip(job?.signerName ?? "") || "Not signed",
      allowPhone: false,
      payload: "",
    };
  }
  if (op.kind === "po-create") {
    return {
      ...base,
      docKind: "po",
      docId: op.po.id,
      docLabel: labeled(op.po.number, op.po.creatorInitials, true),
      place: "Purchase order",
      phoneText: clip(op.po.description),
      shopText: "Not on the shop",
      allowPhone: false,
      payload: "",
    };
  }
  return {
    ...base,
    place: "Work order",
    phoneText: clip(doc?.description ?? ""),
    shopText: job ? "On the shop" : "Not on the shop",
    allowPhone: false,
    payload: "",
  };
}

export function mergeOrders(serverOrders: PurchaseOrder[], localOrders: PurchaseOrder[], queue: QueuedOp[]): PurchaseOrder[] {
  const pending = new Set(queue.filter((op) => op.kind === "po-create").map((op) => (op.kind === "po-create" ? op.po.id : "")));
  const seen = new Set(serverOrders.map((order) => order.id));
  const extras = localOrders.filter((order) => pending.has(order.id) && !seen.has(order.id));
  return [...extras, ...serverOrders];
}
