import assert from "node:assert/strict";
import test from "node:test";
import { decide, decisionView, enqueueOp, mergeJobs, queueAfterSend, settleSent, type QueuedOp } from "./offline.ts";
import { nextShortCode, personInitials } from "./prefix.ts";
import type { Job, LaborLine, PartLine } from "./types.ts";

function job(patch: Partial<Job> = {}): Job {
  return {
    id: "job-1",
    number: 1001,
    creatorInitials: "",
    customerName: "Sam",
    company: "Harbor",
    phone: "",
    email: "",
    street: "",
    state: "",
    zip: "",
    contactPhone: "",
    truckMake: "",
    truckModel: "",
    truckSerial: "",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    orderType: "repair",
    pmPlan: null,
    pmChecks: {},
    description: "",
    workNotes: "base",
    status: "pending",
    createdAt: "2026-01-01T00:00:00.000Z",
    startedAt: "2026-01-01T00:00:00.000Z",
    completedAt: null,
    labor: [],
    parts: [],
    taxPercent: 0,
    signature: null,
    signerName: "",
    signedAt: null,
    qbSentAt: null,
    qbSentHash: null,
    paidAt: null,
    ...patch,
    assignedUserId: patch.assignedUserId ?? "",
    assignedName: patch.assignedName ?? "",
  };
}

const labor = (patch: Partial<LaborLine> = {}): LaborLine => ({
  id: "line-1",
  description: "",
  hours: 1,
  rate: 135,
  addedBy: "",
  ...patch,
});

const part = (patch: Partial<PartLine> = {}): PartLine => ({
  id: "part-1",
  partNumber: "",
  description: "",
  qty: 1,
  price: 0,
  addedBy: "",
  ...patch,
});

test("notes stay one queue item and keep the original base", () => {
  const first: QueuedOp = { id: "n1", kind: "notes", jobId: "job-1", workNotes: "one", base: "base" };
  const second: QueuedOp = { id: "n2", kind: "notes", jobId: "job-1", workNotes: "two", base: "one" };
  const queue = enqueueOp(enqueueOp([], first), second);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind === "notes" && queue[0].workNotes, "two");
  assert.equal(queue[0].kind === "notes" && queue[0].base, "base");
});

test("removing a line that has not synced drops it instead of deleting twice", () => {
  const queue = enqueueOp(
    [{ id: "a", kind: "labor-add", jobId: "job-1", lineId: "line-1" }],
    { id: "r", kind: "labor-remove", jobId: "job-1", lineId: "line-1", base: null },
  );
  assert.deepEqual(queue, []);
});

test("an edit made while that upload is in progress stays queued", () => {
  const sending: QueuedOp = { id: "n1", kind: "notes", jobId: "job-1", workNotes: "one", base: "base", sending: true };
  const edited: QueuedOp = { id: "n2", kind: "notes", jobId: "job-1", workNotes: "two", base: "one" };
  const queue = enqueueOp([sending], edited);
  assert.equal(queue.length, 2);
  assert.equal(queue[0].kind === "notes" && queue[0].workNotes, "one");
  assert.equal(queue[1].kind === "notes" && queue[1].workNotes, "two");
  const laborSending: QueuedOp = {
    id: "s",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "first" }),
    base: labor(),
    sending: true,
  };
  const laborNext = enqueueOp([laborSending], {
    id: "s2",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "second" }),
    base: labor({ description: "first" }),
  });
  assert.equal(laborNext.length, 2);
  assert.equal(laborNext[1].kind === "labor-save" && laborNext[1].line.description, "second");
  const partSending: QueuedOp = {
    id: "p",
    kind: "part-save",
    jobId: "job-1",
    lineId: "part-1",
    line: part({ description: "first" }),
    base: part(),
    sending: true,
  };
  const partNext = enqueueOp([partSending], {
    id: "p2",
    kind: "part-save",
    jobId: "job-1",
    lineId: "part-1",
    line: part({ description: "second" }),
    base: part({ description: "first" }),
  });
  assert.equal(partNext.length, 2);
  const finished = queueAfterSend(queue, sending);
  assert.equal(finished.length, 1);
  assert.equal(finished[0].kind === "notes" && finished[0].workNotes, "two");
  const folded = queueAfterSend([{ ...sending, workNotes: "two" }], sending);
  assert.equal(folded.length, 1);
  assert.equal(folded[0].kind === "notes" && folded[0].workNotes, "two");
  assert.equal(folded[0].sending, false);
});

test("removing a line while its add is uploading still removes it", () => {
  const queue = enqueueOp(
    [
      { id: "a", kind: "labor-add", jobId: "job-1", lineId: "line-1", sending: true },
      { id: "s", kind: "labor-save", jobId: "job-1", lineId: "line-1", line: labor({ description: "draft" }), base: labor() },
    ],
    { id: "r", kind: "labor-remove", jobId: "job-1", lineId: "line-1", base: null },
  );
  assert.deepEqual(
    queue.map((item) => item.kind),
    ["labor-add", "labor-remove"],
  );
  const parts = enqueueOp(
    [{ id: "a", kind: "part-add", jobId: "job-1", lineId: "part-1", sending: true }],
    { id: "r", kind: "part-remove", jobId: "job-1", lineId: "part-1", base: null },
  );
  assert.deepEqual(
    parts.map((item) => item.kind),
    ["part-add", "part-remove"],
  );
});

test("a repeated labor save does not create a second line update", () => {
  const queue = enqueueOp(
    [{ id: "s", kind: "labor-save", jobId: "job-1", lineId: "line-1", line: labor({ description: "first" }), base: labor() }],
    { id: "s2", kind: "labor-save", jobId: "job-1", lineId: "line-1", line: labor({ description: "second" }), base: labor({ description: "first" }) },
  );
  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind === "labor-save" && queue[0].line.description, "second");
  assert.equal(queue[0].kind === "labor-save" && queue[0].base?.description, "");
});

test("a longer labor line continues the shop draft instead of conflicting", () => {
  const op: QueuedOp = {
    id: "s",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "Replaced the hydraulic hose", hours: 2, rate: 135 }),
    base: labor({ description: "" }),
  };
  const shop = job({ labor: [labor({ description: "Replaced the", hours: 1, rate: 135 })] });
  assert.equal(decide(op, shop, []).type, "run");
});

test("a different labor line still conflicts", () => {
  const op: QueuedOp = {
    id: "s",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "Replaced the hose", hours: 2 }),
    base: labor(),
  };
  const shop = job({ labor: [labor({ description: "Customer declined the repair", hours: 1 })] });
  assert.equal(decide(op, shop, []).type, "conflict");
});

test("a save that lands mid-typing becomes the base for the finished line", () => {
  const sent: QueuedOp = {
    id: "s",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "Replaced the", hours: 1 }),
    base: labor(),
    sending: true,
  };
  const finished: QueuedOp = {
    id: "s2",
    kind: "labor-save",
    jobId: "job-1",
    lineId: "line-1",
    line: labor({ description: "Replaced the hydraulic hose", hours: 2 }),
    base: labor(),
  };
  const settled = settleSent([sent, finished], sent);
  assert.equal(settled.length, 1);
  const kept = settled[0];
  assert.equal(kept.kind === "labor-save" && kept.line.description, "Replaced the hydraulic hose");
  assert.equal(kept.kind === "labor-save" && kept.line.hours, 2);
  assert.equal(kept.kind === "labor-save" && kept.base?.description, "Replaced the");
  assert.equal(kept.kind === "labor-save" && kept.base?.hours, 1);
});

test("notes run when the shop copy still matches the base", () => {
  const op: QueuedOp = { id: "n", kind: "notes", jobId: "job-1", workNotes: "mine", base: "base" };
  assert.equal(decide(op, job(), []).type, "run");
});

test("notes are flagged when the shop copy changed", () => {
  const op: QueuedOp = { id: "n", kind: "notes", jobId: "job-1", workNotes: "mine", base: "base" };
  const step = decide(op, job({ workNotes: "theirs" }), []);
  assert.equal(step.type, "conflict");
  if (step.type === "conflict") assert.equal(step.canKeep, true);
});

test("the same signature syncs once", () => {
  const op: QueuedOp = { id: "sig", kind: "signature", jobId: "job-1", signature: "data:image/png;base64,abc", signerName: "Pat" };
  assert.equal(decide(op, job({ status: "completed", signerName: "Pat" }), []).type, "drop");
});

test("a different signature is kept for review", () => {
  const op: QueuedOp = { id: "sig", kind: "signature", jobId: "job-1", signature: "data:image/png;base64,abc", signerName: "Pat" };
  const step = decide(op, job({ status: "completed", signerName: "Jo" }), []);
  assert.equal(step.type, "conflict");
  if (step.type === "conflict") assert.equal(step.canKeep, false);
});

test("a signed invoice with a zero part price is pending", () => {
  const op: QueuedOp = { id: "sig", kind: "signature", jobId: "job-1", signature: "data:image/png;base64,abc", signerName: "Pat" };
  const local = job({
    status: "pending",
    signature: "data:image/png;base64,abc",
    signerName: "Pat",
    signedAt: "2026-12-27T12:00:00.000Z",
    parts: [part({ partNumber: "SEAL", description: "Seal", price: 0 })],
  });
  const [merged] = mergeJobs([job({ status: "new", parts: local.parts })], [local], [op]);
  assert.equal(merged?.status, "pending");
  assert.equal(merged?.parts[0]?.price, 0);
  assert.equal(merged?.completedAt, null);
});

test("a signature stays open while a part has no price", () => {
  const op: QueuedOp = { id: "sig", kind: "signature", jobId: "job-1", signature: "data:image/png;base64,abc", signerName: "Pat" };
  const local = job({
    status: "pending",
    signature: "data:image/png;base64,abc",
    signerName: "Pat",
    signedAt: "2026-12-27T12:00:00.000Z",
    parts: [part({ partNumber: "SEAL", description: "Seal", price: 0 })],
  });
  const [merged] = mergeJobs([job({ parts: local.parts })], [local], [op]);
  assert.equal(merged?.status, "pending");
  assert.equal(merged?.signerName, "Pat");
  assert.equal(merged?.signature, local.signature);
  assert.equal(decide(op, job({ status: "pending", signerName: "Jo", signature: "data:image/png;base64,zzz" }), []).type, "conflict");
});

test("a signature closes the invoice when every part has a price", () => {
  const op: QueuedOp = { id: "sig", kind: "signature", jobId: "job-1", signature: "data:image/png;base64,abc", signerName: "Pat" };
  const priced = part({ partNumber: "SEAL", description: "Seal", price: 12 });
  const local = job({
    status: "completed",
    signature: "data:image/png;base64,abc",
    signerName: "Pat",
    signedAt: "2026-12-27T12:00:00.000Z",
    completedAt: "2026-12-27T12:00:00.000Z",
    parts: [priced],
  });
  const [merged] = mergeJobs([job({ parts: [priced] })], [local], [op]);
  assert.equal(merged?.status, "completed");
  assert.equal(merged?.signerName, "Pat");
});

test("labor save waits until the added line exists", () => {
  const add: QueuedOp = { id: "a", kind: "labor-add", jobId: "job-1", lineId: "line-1" };
  const save: QueuedOp = { id: "s", kind: "labor-save", jobId: "job-1", lineId: "line-1", line: labor({ description: "chain" }), base: labor() };
  assert.equal(decide(save, job(), [add, save]).type, "wait");
  assert.equal(decide(save, job({ labor: [labor()] }), [save]).type, "run");
});

test("two people with the same initials get different codes", () => {
  assert.equal(nextShortCode("Richard Hogan", "", []), "RH");
  assert.equal(nextShortCode("Rachel Hughes", "", ["RH"]), "RH2");
});

test("a notes conflict tells the owner both copies", () => {
  const op: QueuedOp = { id: "n", kind: "notes", jobId: "job-1", workNotes: "mine", base: "base" };
  const view = decisionView(op, job({ workNotes: "theirs" }), "Notes were changed on another phone.", true);
  assert.equal(view.place, "Work performed");
  assert.equal(view.phoneText, "mine");
  assert.equal(view.shopText, "theirs");
  assert.equal(view.allowPhone, true);
});

test("a no-charge part conflict shows that it is not billed", () => {
  const phone = part({ partNumber: "SEAL", description: "Warranty seal", qty: 1, price: 48, noCharge: true });
  const op: QueuedOp = { id: "p", kind: "part-save", jobId: "job-1", lineId: "part-1", line: phone, base: part({ price: 48 }) };
  const view = decisionView(op, job({ parts: [part({ partNumber: "SEAL", description: "Warranty seal", price: 48 })] }), "That part changed on another phone.", true);
  assert.match(view.phoneText, /No charge/);
  assert.doesNotMatch(view.phoneText, /\$48\.00/);
  const payload = JSON.parse(view.payload) as { line: { noCharge?: boolean } };
  assert.equal(payload.line.noCharge, true);
});

test("initials come from the person's name", () => {
  assert.equal(personInitials("Richard Hogan"), "RH");
  assert.equal(personInitials("Pat"), "PA");
  assert.equal(personInitials("", "sam.harbor@example.com"), "SA");
});

test("an offline work order syncs once and a purchase order waits for its work order", () => {
  const local = job({ id: "local-1", creatorInitials: "RH", number: 1 });
  const create: QueuedOp = { id: "c", kind: "job-create", jobId: "local-1", job: local };
  assert.equal(decide(create, undefined, [create]).type, "run");
  assert.equal(decide(create, local, [create]).type, "drop");
  const po: QueuedOp = {
    id: "p",
    kind: "po-create",
    jobId: "local-1",
    po: {
      id: "po-1",
      number: 1,
      creatorInitials: "RH",
      description: "Chain",
      price: 10,
      cost: 10,
      markup: 0,
      status: "open",
      jobId: "local-1",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  };
  assert.equal(decide(po, undefined, [create, po]).type, "wait");
  assert.equal(decide(po, local, [po]).type, "run");
});

test("merge keeps unsynced notes and does not drop them for the shop copy", () => {
  const local = job({ workNotes: "mine", labor: [labor({ description: "local" })] });
  const server = job({ workNotes: "base", labor: [labor()] });
  const queue: QueuedOp[] = [
    { id: "n", kind: "notes", jobId: "job-1", workNotes: "mine", base: "base" },
    { id: "s", kind: "labor-save", jobId: "job-1", lineId: "line-1", line: labor({ description: "local" }), base: labor() },
  ];
  const [merged] = mergeJobs([server], [local], queue);
  assert.equal(merged.workNotes, "mine");
  assert.equal(merged.labor[0].description, "local");
});
