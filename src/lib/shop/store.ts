import { create } from "zustand";
import {
  addLabor as addLaborFn,
  addPart as addPartFn,
  assignJob as assignJobFn,
  completeJob as completeJobFn,
  closeJob as closeJobFn,
  createJob as createJobFn,
  createCompany as createCompanyFn,
  createPartsOrder as createPartsOrderFn,
  createPurchaseOrder as createPurchaseOrderFn,
  createShop as createShopFn,
  addLogin as addLoginFn,
  deleteJob as deleteJobFn,
  voidJob as voidJobFn,
  getBoard,
  joinShop as joinShopFn,
  readBackup as readBackupFn,
  markQuickBooksSent as markQuickBooksSentFn,
  removeLabor as removeLaborFn,
  removeMember as removeMemberFn,
  removePart as removePartFn,
  reopenJob as reopenJobFn,
  resetInvite as resetInviteFn,
  restoreBackup as restoreBackupFn,
  saveJob,
  saveLabor,
  saveOfflineJob as saveOfflineJobFn,
  saveOfflinePurchaseOrder as saveOfflinePurchaseOrderFn,
  savePart,
  savePartsOrder as savePartsOrderFn,
  savePurchaseOrder as savePurchaseOrderFn,
  saveSettings,
  saveWorkNotes as saveWorkNotesFn,
  setIntakeStatus as setIntakeStatusFn,
  setMemberCode as setMemberCodeFn,
  setMemberRole as setMemberRoleFn,
  setLoginPassword as setLoginPasswordFn,
  startJob as startJobFn,
  acknowledgeDecision as acknowledgeDecisionFn,
  dismissDecision as dismissDecisionFn,
  myResolutions as myResolutionsFn,
  reportDecision as reportDecisionFn,
  resolveDecision as resolveDecisionFn,
  saveNonBillable as saveNonBillableFn,
  listNonBillable as listNonBillableFn,
  updateNonBillable as updateNonBillableFn,
  type ShopBoard,
  type ShopMember,
  type ShopRole,
} from "@/lib/shop/api";
import { passwordError, removeAccessError, roleChangeError } from "@/lib/shop/access";
import type {
  Company,
  Job,
  LaborLine,
  NewCompanyInput,
  NewJobInput,
  NewPartsOrderInput,
  NewPoInput,
  PartLine,
  PartsOrder,
  ShopDecision,
  PurchaseOrder,
  ShopSettings,
} from "@/lib/shop/types";
import { pmPrice } from "@/lib/shop/types";
import { buildBackup, type BackupDecision, type ShopBackup } from "@/lib/shop/backup";
import { personInitials, lineCode, setActivePrefix } from "@/lib/shop/prefix";
import { addOp, readCache, readConflicts, readQueue, takeLocalNumber, writeCache, writeConflicts, writeQueue } from "@/lib/shop/offline-db";
import { unpricedPartCount } from "@/lib/shop/books";
import { browserOnline, decide, decisionView, isOfflineError, mergeJobs, mergeOrders, releaseSend, sameQueuedPayload, settleSent, type QueuedOp, type SyncConflict } from "@/lib/shop/offline";
import { demoActor, isDemo, readDemo, writeDemo, type DemoBoard } from "@/lib/shop/demo";

type JobPatch = Partial<
  Pick<
    Job,
    | "customerName"
    | "company"
    | "phone"
    | "email"
    | "street"
    | "city"
    | "state"
    | "zip"
    | "contactPhone"
    | "truckMake"
    | "truckModel"
    | "truckSerial"
    | "truckSubId"
    | "truckMast"
    | "truckEngineMake"
    | "truckEngineSize"
    | "orderType"
    | "pmPlan"
    | "pmChecks"
    | "description"
    | "workNotes"
    | "taxPercent"
  >
>;

type ShopState = {
  ready: boolean;
  shopId: string | null;
  role: ShopRole;
  shortCode: string;
  members: ShopMember[];
  inviteCode: string;
  error: string | null;
  settings: ShopSettings;
  jobs: Job[];
  nonBillable: NonBillable[];
  purchaseOrders: PurchaseOrder[];
  companies: Company[];
  partsOrders: PartsOrder[];
  userId: string;
  userName: string;
  userEmail: string;
  offline: boolean;
  syncing: boolean;
  pendingSync: number;
  conflicts: SyncConflict[];
  decisions: ShopDecision[];
  refresh: (force?: boolean) => Promise<void>;
  flushEdits: () => Promise<void>;
  createShop: (name: string) => Promise<void>;
  addLogin: (input: { name: string; email: string; password: string; role: ShopRole }) => Promise<void>;
  joinShop: (code: string) => Promise<void>;
  createJob: (input: NewJobInput) => Promise<Job>;
  createCompany: (input: NewCompanyInput) => Promise<Company>;
  createPartsOrder: (input: NewPartsOrderInput) => Promise<PartsOrder>;
  savePartsOrder: (order: PartsOrder) => Promise<PartsOrder>;
  markQuickBooksSent: (jobs: { id: string; hash: string }[], partsOrders: { id: string; hash: string }[]) => Promise<void>;
  updateJob: (id: string, patch: JobPatch) => void;
  setIntakeStatus: (id: string, status: "new" | "pending") => void;
  startJob: (id: string) => void;
  addLabor: (id: string) => void;
  addPart: (id: string) => void;
  updateLabor: (jobId: string, lineId: string, patch: Partial<Pick<LaborLine, "description" | "hours" | "rate" | "warranty" | "afterHours" | "status">>) => void;
  updatePart: (jobId: string, lineId: string, patch: Partial<Pick<PartLine, "partNumber" | "description" | "qty" | "price" | "noCharge" | "taxable">>) => void;
  removeLabor: (jobId: string, lineId: string) => void;
  removePart: (jobId: string, lineId: string) => void;
  completeJob: (id: string, signature: string, signerName: string) => Promise<Job | null>;
  closeJob: (id: string) => void;
  reopenJob: (id: string) => void;
  assignJob: (id: string, userId: string) => Promise<void>;
  deleteJob: (id: string) => void;
  voidJob: (id: string) => void;
  createPurchaseOrder: (input: NewPoInput) => Promise<PurchaseOrder>;
  savePurchaseOrder: (po: PurchaseOrder) => Promise<void>;
  restoreBackup: (backup: ShopBackup) => Promise<void>;
  readBackup: () => Promise<ShopBackup>;
  resetInvite: () => Promise<void>;
  removeMember: (userId: string) => Promise<void>;
  setMemberRole: (userId: string, role: ShopRole) => Promise<void>;
  setLoginPassword: (userId: string, password: string) => Promise<void>;
  setMemberCode: (userId: string, code: string) => Promise<void>;
  resolveDecision: (id: string, choice: "phone" | "shop") => Promise<void>;
  clearSession: () => void;
  updateSettings: (patch: Partial<Omit<ShopSettings, "nextNumber" | "nextPo">>) => void;
  addNonBillable: (day: string, hours: number, description: string) => Promise<void>;
  updateNonBillable: (id: string, hours: number, description: string) => Promise<void>;
  keepMine: (conflictId: string) => Promise<void>;
  useShopCopy: (conflictId: string) => Promise<void>;
};

const defaultSettings: ShopSettings = {
  shopName: "",
  shopPhone: "",
  shopEmail: "",
  laborRate: 135,
  taxPercent: 0,
  nextNumber: 1001,
  nextPo: 1050,
  docPrefix: "",
};

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingSaves = new Map<string, () => Promise<void>>();
const noteBases = new Map<string, string>();
function actorCode(state: { shortCode: string; userName: string; userEmail: string }): string {
  return lineCode(state.shortCode || personInitials(state.userName, state.userEmail));
}
const laborBases = new Map<string, LaborLine | null>();
const partBases = new Map<string, PartLine | null>();

function editing(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

function closedJob(status: string): boolean {
  return status === "completed" || status === "void";
}

function schedule(key: string, fn: () => Promise<void>, delay = 400) {
  pendingSaves.set(key, fn);
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  if (delay < 0) {
    timers.delete(key);
    return;
  }
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      pendingSaves.delete(key);
      void fn().catch((error) => {
        if (!isOfflineError(error)) useShop.setState({ error: message(error) });
      });
    }, delay),
  );
}

async function flushPending() {
  const fns = [...pendingSaves.values()];
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  pendingSaves.clear();
  for (const fn of fns) await fn();
}

function applyBoard(board: ShopBoard): Pick<ShopState, "ready" | "shopId" | "role" | "shortCode" | "members" | "inviteCode" | "settings" | "jobs" | "purchaseOrders" | "companies" | "partsOrders" | "decisions" | "error"> {
  const docPrefix = board.shop?.docPrefix ?? "";
  setActivePrefix(docPrefix);
  if (!board.shop) {
    return {
      ready: true,
      shopId: null,
      role: "tech",
      shortCode: "",
      members: [],
      inviteCode: "",
      settings: defaultSettings,
      jobs: [],
      purchaseOrders: [],
      companies: [],
      partsOrders: [],
      decisions: [],
      error: null,
    };
  }
  return {
    ready: true,
    shopId: board.shop.id,
    role: board.role,
    shortCode: board.shortCode,
    members: board.members,
    inviteCode: board.shop.inviteCode,
    settings: {
      shopName: board.shop.shopName,
      shopPhone: board.shop.shopPhone,
      shopEmail: board.shop.shopEmail,
      laborRate: board.shop.laborRate,
      taxPercent: board.shop.taxPercent,
      nextNumber: board.shop.nextNumber,
      nextPo: board.shop.nextPo,
      docPrefix,
    },
    jobs: board.jobs,
    purchaseOrders: board.purchaseOrders,
    companies: board.companies,
    partsOrders: board.partsOrders,
    decisions: board.decisions,
    error: null,
  };
}

function mapJob(jobs: Job[], id: string, fn: (job: Job) => Job): Job[] {
  return jobs.map((job) => (job.id === id ? fn(job) : job));
}

function message(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Could not save.";
}

function needOnline(): boolean {
  if (isDemo() || browserOnline()) return true;
  useShop.setState({ offline: true, error: "That needs a connection." });
  return false;
}

function saveDemoFromState(): void {
  if (!isDemo()) return;
  const state = useShop.getState();
  const board: DemoBoard = {
    settings: state.settings,
    jobs: state.jobs,
    purchaseOrders: state.purchaseOrders,
    companies: state.companies,
    partsOrders: state.partsOrders,
    decisions: state.decisions,
    members: state.members,
    inviteCode: state.inviteCode,
  };
  writeDemo(board);
}

function mineQueue(queue: QueuedOp[]): QueuedOp[] {
  const userId = useShop.getState().userId;
  return queue.filter((op) => !op.userId || op.userId === userId);
}

function mineConflicts(conflicts: SyncConflict[]): SyncConflict[] {
  const userId = useShop.getState().userId;
  return conflicts.filter((item) => !item.userId || item.userId === userId);
}

async function writeMineConflicts(conflicts: SyncConflict[]): Promise<void> {
  const userId = useShop.getState().userId;
  const others = (await readConflicts()).filter((item) => item.userId && item.userId !== userId);
  await writeConflicts([...others, ...conflicts.map((item) => ({ ...item, userId }))]);
}

async function queueOp(op: QueuedOp): Promise<void> {
  await addOp({ ...op, userId: useShop.getState().userId });
}

function conflictFor(conflicts: SyncConflict[], op: QueuedOp, messageText: string, canKeep: boolean, reported: boolean): SyncConflict[] {
  const field = op.kind === "notes" ? "notes" : op.kind === "signature" ? "signature" : op.kind.startsWith("part") ? "part" : "labor";
  const existing = conflicts.find((item) => item.opId === op.id);
  const next: SyncConflict = {
    id: existing?.id ?? crypto.randomUUID(),
    opId: op.id,
    jobId: op.jobId,
    userId: useShop.getState().userId,
    field,
    message: messageText,
    canKeep,
    reported,
  };
  return [...conflicts.filter((item) => item.opId !== op.id), next];
}

async function runQueued(op: QueuedOp): Promise<string | null> {
  if (op.kind === "start") {
    await startJobFn({ data: { id: op.jobId, lineId: op.lineId } });
    return null;
  }
  if (op.kind === "labor-add") {
    const result = await addLaborFn({ data: { jobId: op.jobId, lineId: op.lineId } });
    return result.ok ? null : result.conflict;
  }
  if (op.kind === "part-add") {
    const result = await addPartFn({ data: { jobId: op.jobId, lineId: op.lineId } });
    return result.ok ? null : result.conflict;
  }
  if (op.kind === "labor-save") {
    const result = await saveLabor({ data: { jobId: op.jobId, line: op.line } });
    return result.ok ? null : result.conflict;
  }
  if (op.kind === "part-save") {
    const result = await savePart({ data: { jobId: op.jobId, line: op.line } });
    return result.ok ? null : result.conflict;
  }
  if (op.kind === "labor-remove") {
    await removeLaborFn({ data: { jobId: op.jobId, lineId: op.lineId } });
    return null;
  }
  if (op.kind === "part-remove") {
    await removePartFn({ data: { jobId: op.jobId, lineId: op.lineId } });
    return null;
  }
  if (op.kind === "job-create") {
    const saved = await saveOfflineJobFn({ data: op.job });
    if (saved.number !== op.job.number) {
      useShop.setState((state) => ({
        jobs: state.jobs.map((job) => (job.id === saved.id ? { ...job, number: saved.number } : job)),
      }));
    }
    return null;
  }
  if (op.kind === "po-create") {
    const saved = await saveOfflinePurchaseOrderFn({ data: op.po });
    useShop.setState((state) => ({
      purchaseOrders: state.purchaseOrders.map((order) =>
        order.id === saved.id ? { ...order, number: saved.number, log: saved.log } : order,
      ),
    }));
    return null;
  }
  if (op.kind === "notes") {
    const result = await saveWorkNotesFn({ data: { id: op.jobId, workNotes: op.workNotes, base: op.base, force: op.force === true } });
    return result.ok ? null : result.conflict;
  }
  try {
    await completeJobFn({ data: { id: op.jobId, signature: op.signature, signerName: op.signerName } });
    return null;
  } catch (error) {
    const text = message(error);
    if (text.includes("Already signed")) return `${text} Your signature is still on this phone.`;
    throw error;
  }
}

let flushing: Promise<void> | null = null;

async function applyOwnerChoices(): Promise<void> {
  const choices = await myResolutionsFn();
  if (choices.length === 0) return;
  let queue = await readQueue();
  let conflicts = mineConflicts(await readConflicts());
  for (const choice of choices) {
    queue = queue.filter((op) => op.id !== choice.opId);
    conflicts = conflicts.filter((item) => item.opId !== choice.opId);
    await acknowledgeDecisionFn({ data: choice.id });
  }
  await writeQueue(queue);
  await writeMineConflicts(conflicts);
}

async function flushFieldQueue(force = false, depth = 0): Promise<void> {
  if (isDemo()) return;
  if (!browserOnline()) {
    useShop.setState({ offline: true, syncing: false });
    return;
  }
  if (!force && (editing() || pendingSaves.size > 0)) return;
  if (flushing) {
    await flushing;
    if (depth >= 3 || (!force && (editing() || pendingSaves.size > 0))) return;
    return flushFieldQueue(force, depth + 1);
  }
  flushing = (async () => {
    useShop.setState({ syncing: true, offline: false });
    try {
      await applyOwnerChoices();
    } catch (error) {
      if (isOfflineError(error)) {
        useShop.setState({ offline: true, syncing: false });
        return;
      }
    }
    let conflicts = mineConflicts(await readConflicts());
    const deferred = new Set<string>();
    let spins = 0;
    while (spins < 40) {
      if (!force && (editing() || pendingSaves.size > 0)) break;
      spins += 1;
      const queue = mineQueue(await readQueue());
      const op = queue.find((item) => !item.sending && !deferred.has(item.id));
      if (!op) break;
      conflicts = mineConflicts(await readConflicts());
      let board: ShopBoard;
      try {
        board = await getBoard();
      } catch (error) {
        if (isOfflineError(error)) {
          useShop.setState({ offline: true, syncing: false, pendingSync: queue.length, conflicts });
          return;
        }
        if (/join a shop/i.test(message(error))) {
          useShop.setState({
            syncing: false,
            pendingSync: queue.length,
            conflicts,
            error: "You're no longer in this shop. Changes stay on this phone until the owner adds you back.",
          });
          return;
        }
        throw error;
      }
      const latest = mineQueue(await readQueue()).find((item) => item.id === op.id);
      if (!latest || latest.sending) continue;
      const liveQueue = mineQueue(await readQueue());
      const step = decide(latest, board.jobs.find((item) => item.id === latest.jobId), liveQueue);
      if (step.type === "wait") {
        deferred.add(latest.id);
        continue;
      }
      if (step.type === "drop") {
        await writeQueue((await readQueue()).filter((item) => item.id !== latest.id));
        conflicts = conflicts.filter((item) => item.opId !== latest.id);
        await writeMineConflicts(conflicts);
        void dismissDecisionFn({ data: latest.id }).catch(() => undefined);
        clearLineBase(latest);
        continue;
      }
      if (step.type === "conflict") {
        if (!force && (editing() || pendingSaves.size > 0)) break;
        const existing = conflicts.find((item) => item.opId === latest.id);
        if (existing?.reported) {
          deferred.add(latest.id);
          continue;
        }
        let reported = false;
        try {
          await reportDecisionFn({ data: decisionView(latest, board.jobs.find((item) => item.id === latest.jobId), step.message, step.canKeep) });
          reported = true;
        } catch (error) {
          if (isOfflineError(error)) {
            useShop.setState({ offline: true, syncing: false, pendingSync: liveQueue.length, conflicts });
            return;
          }
        }
        conflicts = conflictFor(conflicts, latest, step.message, step.canKeep, reported);
        await writeMineConflicts(conflicts);
        deferred.add(latest.id);
        continue;
      }
      const fresh = mineQueue(await readQueue()).find((item) => item.id === latest.id);
      if (!fresh || fresh.sending) continue;
      if (!sameQueuedPayload(fresh, latest)) continue;
      try {
        await writeQueue((await readQueue()).map((item) => (item.id === fresh.id ? { ...fresh, sending: true } : item)));
        const sent = { ...fresh, sending: true as const };
        const blocked = await runQueued(sent);
        if (blocked) {
          await writeQueue(releaseSend(await readQueue(), fresh.id));
          const canKeep = blocked.includes("still on this phone");
          let reported = false;
          try {
            await reportDecisionFn({ data: decisionView(fresh, board.jobs.find((item) => item.id === fresh.jobId), blocked, canKeep) });
            reported = true;
          } catch (error) {
            if (isOfflineError(error)) {
              useShop.setState({ offline: true, syncing: false, pendingSync: liveQueue.length, conflicts });
              return;
            }
          }
          conflicts = conflictFor(conflicts, fresh, blocked, canKeep, reported);
          await writeMineConflicts(conflicts);
          deferred.add(fresh.id);
          continue;
        }
        const settled = settleSent(await readQueue(), sent);
        await writeQueue(settled);
        const kept = settled.some((item) => item.id === fresh.id);
        if (!kept) {
          conflicts = conflicts.filter((item) => item.opId !== fresh.id);
          await writeMineConflicts(conflicts);
          clearLineBase(fresh);
          void dismissDecisionFn({ data: fresh.id }).catch(() => undefined);
        } else if (sent.kind === "labor-save") {
          laborBases.set(sent.lineId, sent.line);
        } else if (sent.kind === "part-save") {
          partBases.set(sent.lineId, sent.line);
        } else if (sent.kind === "notes") {
          noteBases.set(sent.jobId, sent.workNotes);
        }
      } catch (error) {
        await writeQueue(releaseSend(await readQueue(), fresh.id));
        if (isOfflineError(error)) {
          useShop.setState({ offline: true, syncing: false, pendingSync: queue.length, conflicts });
          return;
        }
        if (/join a shop/i.test(message(error))) {
          useShop.setState({
            syncing: false,
            pendingSync: queue.length,
            conflicts,
            error: "You're no longer in this shop. Changes stay on this phone until the owner adds you back.",
          });
          return;
        }
        conflicts = conflictFor(conflicts, fresh, message(error), false, false);
        await writeMineConflicts(conflicts);
        deferred.add(fresh.id);
      }
    }
    const pending = mineQueue(await readQueue()).length;
    useShop.setState({ syncing: false, offline: false, pendingSync: pending, conflicts: mineConflicts(await readConflicts()) });
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

function clearLineBase(op: QueuedOp): void {
  if (op.kind === "notes") noteBases.delete(op.jobId);
  if (op.kind === "labor-save" || op.kind === "labor-remove") laborBases.delete(op.lineId);
  if (op.kind === "part-save" || op.kind === "part-remove") partBases.delete(op.lineId);
}

async function persistLocal(): Promise<void> {
  const state = useShop.getState();
  const queue = mineQueue(await readQueue());
  const conflicts = mineConflicts(await readConflicts());
  if (state.userId && state.shopId) {
    await writeCache({
      userId: state.userId,
      shopId: state.shopId,
      role: state.role,
      settings: state.settings,
      jobs: state.jobs.filter((job) => job.status !== "completed" || queue.some((op) => op.jobId === job.id)),
      purchaseOrders: state.purchaseOrders,
    });
  }
  useShop.setState({ pendingSync: queue.length, conflicts, offline: !browserOnline(), syncing: false });
}

async function restoreOffline(): Promise<void> {
  const state = useShop.getState();
  const cache = await readCache();
  const queue = mineQueue(await readQueue());
  const conflicts = mineConflicts(await readConflicts());
  if (!cache || cache.userId !== state.userId) {
    useShop.setState({ ready: true, offline: true, syncing: false, pendingSync: queue.length, conflicts });
    return;
  }
  setActivePrefix(cache.settings.docPrefix);
  const memoryJobs = state.jobs.length ? state.jobs : cache.jobs;
  useShop.setState({
    ready: true,
    shopId: cache.shopId,
    role: cache.role,
    settings: cache.settings,
    jobs: mergeJobs(cache.jobs, memoryJobs, queue),
    purchaseOrders: mergeOrders(cache.purchaseOrders ?? [], state.purchaseOrders, queue),
    offline: true,
    syncing: false,
    pendingSync: queue.length,
    conflicts,
    error: null,
  });
}

export const useShop = create<ShopState>((set, get) => ({
  ready: false,
  shopId: null,
  role: "tech",
  shortCode: "",
  members: [],
  inviteCode: "",
  error: null,
  settings: defaultSettings,
  jobs: [],
  nonBillable: [],
  purchaseOrders: [],
  companies: [],
  partsOrders: [],
  userId: "",
  userName: "",
  userEmail: "",
  offline: false,
  syncing: false,
  pendingSync: 0,
  conflicts: [],
  decisions: [],

  refresh: async (force = false) => {
    void force;
    if (isDemo()) {
      if (editing() || pendingSaves.size > 0) return;
      const saved = readDemo();
      const actor = demoActor();
      const board = {
        shop: {
          id: "demo",
          shopName: saved.settings.shopName,
          shopPhone: saved.settings.shopPhone,
          shopEmail: saved.settings.shopEmail,
          laborRate: saved.settings.laborRate,
          taxPercent: saved.settings.taxPercent,
          nextNumber: saved.settings.nextNumber,
          nextPo: saved.settings.nextPo,
          inviteCode: saved.inviteCode,
          docPrefix: saved.settings.docPrefix,
        },
        role: actor.role,
        shortCode: actor.shortCode,
        members: saved.members,
        jobs: saved.jobs,
        purchaseOrders: saved.purchaseOrders,
        companies: saved.companies,
        partsOrders: saved.partsOrders,
        decisions: saved.decisions,
      };
      set({
        ...applyBoard(board),
        nonBillable: saved.nonBillable || [],
        userId: actor.userId,
        userName: actor.name,
        userEmail: actor.email,
        ready: true,
        offline: true,
        syncing: false,
        pendingSync: 0,
        conflicts: [],
        error: null,
      });
      return;
    }
    if (editing() || pendingSaves.size > 0) return;
    if (!browserOnline()) {
      await restoreOffline();
      return;
    }
    try {
      await flushFieldQueue();
      const board = await getBoard();
      if (editing() || pendingSaves.size > 0) return;
      const queue = mineQueue(await readQueue());
      const cache = await readCache();
      const localJobs = get().jobs.length > 0 ? get().jobs : cache && cache.userId === get().userId ? cache.jobs : [];
      const merged = mergeJobs(board.jobs, localJobs, queue);
      const localOrders = get().purchaseOrders.length > 0 ? get().purchaseOrders : (cache?.purchaseOrders ?? []);
      const orders = mergeOrders(board.purchaseOrders, localOrders, queue);
      const next = applyBoard({ ...board, jobs: merged, purchaseOrders: orders });
      const conflicts = mineConflicts(await readConflicts());
      set({ ...next, offline: false, syncing: false, pendingSync: queue.length, conflicts });
      try {
        const list = await listNonBillableFn();
        if (Array.isArray(list)) set({ nonBillable: list });
      } catch (e) {
        console.error("non-billable load failed", e);
      }
      if (get().userId && board.shop) {
        await writeCache({
          userId: get().userId,
          shopId: board.shop.id,
          role: next.role,
          settings: next.settings,
          jobs: merged.filter((job) => job.status !== "completed" || queue.some((op) => op.jobId === job.id)),
          purchaseOrders: orders,
        });
      }
    } catch (error) {
      if (isOfflineError(error)) {
        await restoreOffline();
        return;
      }
      const text = message(error);
      const noisy = text.includes("content-type") || text.startsWith("Invariant failed");
      if (/join a shop/i.test(text)) {
        set({
          ready: true,
          syncing: false,
          error: "You're no longer in this shop. Changes stay on this phone until the owner adds you back.",
        });
        return;
      }
      if (get().shopId) {
        set({ ready: true, error: noisy ? null : text, syncing: false });
        return;
      }
      set({ ready: true, error: noisy ? "Couldn't load the shop. Try again." : text, syncing: false });
    }
  },

  flushEdits: async () => {
    const active = typeof document !== "undefined" ? document.activeElement : null;
    if (active instanceof HTMLElement) active.blur();
    await flushPending();
    await flushFieldQueue(true);
    if (pendingSaves.size > 0) await flushPending();
    await flushFieldQueue(true);
  },

  createShop: async (name) => {
    if (isDemo()) throw new Error("The demo shop is already open.");
    if (!needOnline()) throw new Error("That needs a connection.");
    const board = await createShopFn({ data: name });
    set(applyBoard(board));
  },

  addLogin: async (input) => {
    if (isDemo()) {
      const state = get();
      if (state.role !== "owner") throw new Error("Only an administrator can add a login.");
      const email = input.email.trim().toLowerCase();
      if (state.members.some((member) => member.email.toLowerCase() === email)) throw new Error("That email is already a login.");
      set({
        members: [
          ...state.members,
          { userId: crypto.randomUUID(), name: input.name.trim(), email, role: input.role, shortCode: "DM" },
        ],
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) throw new Error("That needs a connection.");
    const board = await addLoginFn({ data: input });
    set(applyBoard(board));
  },

  joinShop: async (code) => {
    if (isDemo()) throw new Error("The demo shop is already open.");
    if (!needOnline()) throw new Error("That needs a connection.");
    const board = await joinShopFn({ data: code });
    set(applyBoard(board));
  },

  createJob: async (input) => {
    if (isDemo()) {
      const state = get();
      const number = state.settings.nextNumber;
      const job: Job = {
        id: crypto.randomUUID(),
        number,
        creatorInitials: actorCode(state),
        customerName: input.customerName,
        company: input.company,
        phone: input.phone,
        email: input.email,
        street: input.street,
        city: input.city ?? "",
        state: input.state,
        zip: input.zip,
        contactPhone: input.contactPhone,
        truckMake: input.truckMake,
        truckModel: input.truckModel,
        truckSerial: input.truckSerial,
        truckSubId: input.truckSubId,
        truckMast: input.truckMast,
        truckEngineMake: input.truckEngineMake,
        truckEngineSize: input.truckEngineSize,
        orderType: input.orderType === "pm" ? "pm" : "repair",
        pmPlan: input.orderType === "pm" ? input.pmPlan : null,
        pmChecks: {},
        description: input.description,
        workNotes: "",
        status: input.status === "pending" ? "pending" : "new",
        createdAt: new Date().toISOString(),
        startedAt: null,
        completedAt: null,
        labor: [],
        parts: [],
        taxPercent: state.settings.taxPercent,
        signature: null,
        signerName: "",
        signedAt: null,
        qbSentAt: null,
        qbSentHash: null,
        paidAt: null,
        assignedUserId: state.members.find((member) => member.userId === input.assignedUserId)?.userId ?? "",
        assignedName: state.members.find((member) => member.userId === input.assignedUserId)?.name ?? "",
      };
      const companyName = input.company.trim();
      const companies = companyName && !state.companies.some((item) => item.name.toLowerCase() === companyName.toLowerCase())
        ? [...state.companies, {
            id: crypto.randomUUID(),
            name: companyName,
            phone: input.phone,
            email: input.email,
            street: input.street,
            city: input.city ?? "",
            state: input.state,
            zip: input.zip,
            contactName: input.customerName,
            contactPhone: input.contactPhone,
            createdAt: job.createdAt,
          }].sort((a, b) => a.name.localeCompare(b.name))
        : state.companies;
      set({
        jobs: [job, ...state.jobs],
        companies,
        settings: { ...state.settings, nextNumber: number + 1 },
        error: null,
        offline: true,
      });
      saveDemoFromState();
      return job;
    }
    if (browserOnline()) {
      try {
        const job = await createJobFn({ data: input });
        set({ jobs: [job, ...get().jobs.filter((item) => item.id !== job.id)], error: null, offline: false });
        return job;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
      }
    }
    const state = get();
    if (!state.userId || !state.shopId) throw new Error("That needs a connection.");
    const initials = state.shortCode || personInitials(state.userName, state.userEmail);
    const number = await takeLocalNumber(state.userId, state.shopId, "job");
    const job: Job = {
      id: crypto.randomUUID(),
      number,
      creatorInitials: initials,
      customerName: input.customerName,
      company: input.company,
      phone: input.phone,
      email: input.email,
      street: input.street,
      city: input.city ?? "",
      state: input.state,
      zip: input.zip,
      contactPhone: input.contactPhone,
      truckMake: input.truckMake,
      truckModel: input.truckModel,
      truckSerial: input.truckSerial,
      truckSubId: input.truckSubId,
      truckMast: input.truckMast,
      truckEngineMake: input.truckEngineMake,
      truckEngineSize: input.truckEngineSize,
      orderType: input.orderType === "pm" ? "pm" : "repair",
      pmPlan: null,
      pmChecks: {},
      description: input.description,
      workNotes: "",
      status: input.status === "pending" ? "pending" : "new",
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      labor: [],
      parts: [],
      taxPercent: state.settings.taxPercent,
      signature: null,
      signerName: "",
      signedAt: null,
      qbSentAt: null,
      qbSentHash: null,
      paidAt: null,
      assignedUserId: state.members.find((member) => member.userId === input.assignedUserId)?.userId ?? "",
      assignedName: state.members.find((member) => member.userId === input.assignedUserId)?.name ?? "",
    };
    set({ jobs: [job, ...state.jobs], offline: true, error: null });
    await queueOp({ id: crypto.randomUUID(), kind: "job-create", jobId: job.id, job });
    await flushFieldQueue();
    await persistLocal();
    return job;
  },

  createCompany: async (input) => {
    if (isDemo()) {
      const company: Company = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      set((state) => ({
        companies: [...state.companies.filter((item) => item.name.toLowerCase() !== company.name.toLowerCase()), company].sort((a, b) => a.name.localeCompare(b.name)),
        error: null,
      }));
      saveDemoFromState();
      return company;
    }
    if (!needOnline()) throw new Error("That needs a connection.");
    const company = await createCompanyFn({ data: input });
    set((state) => ({
      companies: [...state.companies.filter((item) => item.id !== company.id), company].sort((a, b) => a.name.localeCompare(b.name)),
      error: null,
    }));
    return company;
  },

  createPartsOrder: async (input) => {
    if (isDemo()) {
      const number = get().partsOrders.reduce((max, order) => Math.max(max, order.number), 500) + 1;
      const now = new Date().toISOString();
      const order: PartsOrder = {
        ...input,
        id: crypto.randomUUID(),
        number,
        creatorInitials: actorCode(get()),
        createdAt: now,
        qbSentAt: null,
        qbSentHash: null,
        paidAt: null,
        log: [{ id: crypto.randomUUID(), person: "Demo", initials: "DM", action: "Created", at: now }],
      };
      set((state) => ({ partsOrders: [order, ...state.partsOrders], error: null }));
      saveDemoFromState();
      return order;
    }
    if (!needOnline()) throw new Error("That needs a connection.");
    const order = await createPartsOrderFn({ data: input });
    set((state) => ({
      partsOrders: [order, ...state.partsOrders.filter((item) => item.id !== order.id)],
      error: null,
    }));
    return order;
  },

  savePartsOrder: async (order) => {
    if (isDemo()) {
      const saved: PartsOrder = {
        ...order,
        log: [{ id: crypto.randomUUID(), person: "Demo", initials: "DM", action: "Updated", at: new Date().toISOString() }, ...(order.log ?? [])],
      };
      set((state) => ({ partsOrders: state.partsOrders.map((item) => (item.id === saved.id ? saved : item)), error: null }));
      saveDemoFromState();
      return saved;
    }
    if (!needOnline()) throw new Error("That needs a connection.");
    const saved = await savePartsOrderFn({ data: order });
    set((state) => ({
      partsOrders: state.partsOrders.map((item) => (item.id === saved.id ? saved : item)),
      error: null,
    }));
    return saved;
  },

  markQuickBooksSent: async (jobs, partsOrders) => {
    if (jobs.length === 0 && partsOrders.length === 0) return;
    if (!needOnline()) return;
    const sentAt = new Date().toISOString();
    const jobHashes = new Map(jobs.map((row) => [row.id, row.hash]));
    const orderHashes = new Map(partsOrders.map((row) => [row.id, row.hash]));
    set((state) => ({
      jobs: state.jobs.map((job) => {
        const hash = jobHashes.get(job.id);
        return hash ? { ...job, qbSentAt: sentAt, qbSentHash: hash } : job;
      }),
      partsOrders: state.partsOrders.map((order) => {
        const hash = orderHashes.get(order.id);
        return hash ? { ...order, qbSentAt: sentAt, qbSentHash: hash } : order;
      }),
    }));
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    await markQuickBooksSentFn({ data: { jobs, partsOrders } });
  },

  updateJob: (id, patch) => {
    const { taxPercent, ...withoutTax } = patch;
    const safe = get().role === "tech" ? withoutTax : patch;
    const previous = get().jobs.find((item) => item.id === id);
    if (!previous || closedJob(previous.status)) {
      set({ error: previous ? "This work order is closed." : "That work order is not on this shop." });
      return;
    }
    const apply = (job: Job): Job => {
      const next = { ...job, ...safe };
      if (safe.orderType !== undefined || safe.pmPlan !== undefined) {
        const plan = next.orderType === "pm" ? next.pmPlan : null;
        const changed = plan !== job.pmPlan || next.orderType !== job.orderType;
        next.pmAmount = plan ? (changed || !(job.pmAmount && job.pmAmount > 0) ? pmPrice(plan) : job.pmAmount) : 0;
      }
      return next;
    };
    if (isDemo()) {
      set({ jobs: mapJob(get().jobs, id, apply), error: null });
      saveDemoFromState();
      return;
    }
    const { workNotes, ...rest } = safe;
    const restKeys = Object.entries(rest).filter(([, value]) => value !== undefined);
    const online = browserOnline();
    const nextPatch: JobPatch = {
      ...(workNotes !== undefined ? { workNotes } : {}),
      ...(online ? Object.fromEntries(restKeys) : {}),
    };
    set({
      jobs: mapJob(get().jobs, id, (job) => {
        const next = { ...job, ...nextPatch };
        if (nextPatch.orderType !== undefined || nextPatch.pmPlan !== undefined) {
          const plan = next.orderType === "pm" ? next.pmPlan : null;
          const changed = plan !== job.pmPlan || next.orderType !== job.orderType;
          next.pmAmount = plan ? (changed || !(job.pmAmount && job.pmAmount > 0) ? pmPrice(plan) : job.pmAmount) : 0;
        }
        return next;
      }),
      error: restKeys.length > 0 && !online ? "That change needs a connection." : null,
    });
    if (workNotes !== undefined) {
      if (!noteBases.has(id)) noteBases.set(id, previous.workNotes);
      schedule(`notes:${id}`, async () => {
        const job = useShop.getState().jobs.find((item) => item.id === id);
        if (!job) return;
        const existing = mineQueue(await readQueue()).find((item) => item.kind === "notes" && item.jobId === id);
        const base = existing && existing.kind === "notes" ? existing.base : (noteBases.get(id) ?? previous.workNotes);
        await queueOp({ id: crypto.randomUUID(), kind: "notes", jobId: id, workNotes: job.workNotes, base });
        await flushFieldQueue();
        await persistLocal();
      }, -1);
    }
    if (restKeys.length === 0 || !online) return;
    schedule(`job:${id}`, async () => {
      const job = useShop.getState().jobs.find((item) => item.id === id);
      if (!job || closedJob(job.status)) {
        set({ error: "This work order is closed." });
        return;
      }
      try {
        await saveJob({
        data: {
          id: job.id,
          customerName: job.customerName,
          company: job.company,
          phone: job.phone,
          email: job.email,
          street: job.street,
          city: job.city ?? "",
          state: job.state,
          zip: job.zip,
          contactPhone: job.contactPhone,
          truckMake: job.truckMake,
          truckModel: job.truckModel,
          truckSerial: job.truckSerial,
          truckSubId: job.truckSubId,
          truckMast: job.truckMast,
          truckEngineMake: job.truckEngineMake,
          truckEngineSize: job.truckEngineSize,
          orderType: job.orderType === "pm" ? "pm" : "repair",
          pmPlan: job.orderType === "pm" ? job.pmPlan : null,
          pmChecks: job.pmChecks,
          description: job.description,
          workNotes: job.workNotes,
          taxPercent: job.taxPercent,
        },
      });
      } catch (error) {
        set({ error: message(error) });
      }
    }, -1);
  },

  setIntakeStatus: (id, status) => {
    if (isDemo()) {
      set({
        jobs: mapJob(get().jobs, id, (job) => (job.startedAt || closedJob(job.status) ? job : { ...job, status })),
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    set({
      jobs: mapJob(get().jobs, id, (job) => (job.startedAt || closedJob(job.status) ? job : { ...job, status })),
    });
    void setIntakeStatusFn({ data: { id, status } }).catch((error) => {
      if (!isOfflineError(error)) void get().refresh(true);
    });
  },

  startJob: (id) => {
    const current = get().jobs.find((job) => job.id === id);
    if (!current || current.startedAt || closedJob(current.status)) return;
    const settings = get().settings;
    const lineId = crypto.randomUUID();
    const isPm = current.orderType === "pm";
    set({
      jobs: mapJob(get().jobs, id, (job) => ({
        ...job,
        status: "pending",
        startedAt: new Date().toISOString(),
        taxPercent: settings.taxPercent,
        labor: isPm ? job.labor : [{ id: lineId, description: "", hours: 1, rate: settings.laborRate, addedBy: actorCode(get()), addedAt: new Date().toISOString() }],
      })),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    void queueOp({ id: crypto.randomUUID(), kind: "start", jobId: id, lineId }).then(() => flushFieldQueue()).then(() => persistLocal());
  },

  addLabor: (id) => {
    const current = get().jobs.find((job) => job.id === id);
    if (!current?.startedAt || closedJob(current.status)) return;
    const lineId = crypto.randomUUID();
    const rate = get().settings.laborRate;
    set({
      jobs: mapJob(get().jobs, id, (job) => ({
        ...job,
        labor: [...job.labor, { id: lineId, description: "", hours: 1, rate, addedBy: actorCode(get()), addedAt: new Date().toISOString() }],
      })),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    schedule(`labor-add:${lineId}`, async () => {
      await queueOp({ id: crypto.randomUUID(), kind: "labor-add", jobId: id, lineId });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  addPart: (id) => {
    const current = get().jobs.find((job) => job.id === id);
    if (!current?.startedAt || closedJob(current.status)) return;
    const lineId = crypto.randomUUID();
    set({
      jobs: mapJob(get().jobs, id, (job) => ({
        ...job,
        parts: [...job.parts, { id: lineId, partNumber: "", description: "", qty: 1, price: 0, addedBy: actorCode(get()), taxable: true }],
      })),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    schedule(`part-add:${lineId}`, async () => {
      await queueOp({ id: crypto.randomUUID(), kind: "part-add", jobId: id, lineId });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  updateLabor: (jobId, lineId, patch) => {
    const previous = get().jobs.find((job) => job.id === jobId)?.labor.find((line) => line.id === lineId) ?? null;
    if (!laborBases.has(lineId)) laborBases.set(lineId, previous ? { ...previous } : null);
    set({
      jobs: mapJob(get().jobs, jobId, (job) => {
        if (!job.startedAt || closedJob(job.status)) return job;
        return {
          ...job,
          labor: job.labor.map((line) => {
            if (line.id !== lineId) return line;
            const lineDay = (line.addedAt || job.startedAt || job.createdAt || "").slice(0, 10);
            const today = new Date().toISOString().slice(0, 10);
            if (get().role !== "owner" && lineDay && lineDay < today) return line;
            const next = { ...line, ...patch };
            if (get().role === "tech" && !("afterHours" in patch)) next.rate = line.rate;
            const claiming = !line.description.trim() && next.description.trim();
            return claiming ? { ...next, addedBy: actorCode(get()) } : next;
          }),
        };
      }),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    schedule(`labor:${lineId}`, async () => {
      const line = useShop.getState().jobs.find((item) => item.id === jobId)?.labor.find((item) => item.id === lineId);
      if (!line) return;
      const existing = mineQueue(await readQueue()).find((item) => item.kind === "labor-save" && item.lineId === lineId);
      const base = existing && existing.kind === "labor-save" ? existing.base : (laborBases.get(lineId) ?? null);
      await queueOp({ id: crypto.randomUUID(), kind: "labor-save", jobId, lineId, line, base });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  updatePart: (jobId, lineId, patch) => {
    const previous = get().jobs.find((job) => job.id === jobId)?.parts.find((line) => line.id === lineId) ?? null;
    if (!partBases.has(lineId)) partBases.set(lineId, previous ? { ...previous } : null);
    set({
      jobs: mapJob(get().jobs, jobId, (job) => {
        if (!job.startedAt || closedJob(job.status)) return job;
        return {
          ...job,
          parts: job.parts.map((line) => {
            if (line.id !== lineId) return line;
            const next = { ...line, ...patch, ...(get().role === "tech" ? { price: line.price, noCharge: line.noCharge } : {}) };
            const blank = !line.partNumber.trim() && !line.description.trim();
            const claiming = blank && (next.partNumber.trim() || next.description.trim());
            return claiming ? { ...next, addedBy: actorCode(get()) } : next;
          }),
        };
      }),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    schedule(`part:${lineId}`, async () => {
      const line = useShop.getState().jobs.find((item) => item.id === jobId)?.parts.find((item) => item.id === lineId);
      if (!line) return;
      const existing = mineQueue(await readQueue()).find((item) => item.kind === "part-save" && item.lineId === lineId);
      const base = existing && existing.kind === "part-save" ? existing.base : (partBases.get(lineId) ?? null);
      await queueOp({ id: crypto.randomUUID(), kind: "part-save", jobId, lineId, line, base });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  removeLabor: (jobId, lineId) => {
    const unsentAdd = pendingSaves.has(`labor-add:${lineId}`);
    pendingSaves.delete(`labor-add:${lineId}`);
    const timer = timers.get(`labor:${lineId}`);
    if (timer) clearTimeout(timer);
    timers.delete(`labor:${lineId}`);
    pendingSaves.delete(`labor:${lineId}`);
    const previous = get().jobs.find((job) => job.id === jobId)?.labor.find((line) => line.id === lineId) ?? null;
    set({
      jobs: mapJob(get().jobs, jobId, (job) => ({ ...job, labor: job.labor.filter((line) => line.id !== lineId) })),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    if (unsentAdd) return;
    schedule(`labor-remove:${lineId}`, async () => {
      await queueOp({ id: crypto.randomUUID(), kind: "labor-remove", jobId, lineId, base: laborBases.get(lineId) ?? previous });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  removePart: (jobId, lineId) => {
    const unsentAdd = pendingSaves.has(`part-add:${lineId}`);
    pendingSaves.delete(`part-add:${lineId}`);
    const timer = timers.get(`part:${lineId}`);
    if (timer) clearTimeout(timer);
    timers.delete(`part:${lineId}`);
    pendingSaves.delete(`part:${lineId}`);
    const previous = get().jobs.find((job) => job.id === jobId)?.parts.find((line) => line.id === lineId) ?? null;
    set({
      jobs: mapJob(get().jobs, jobId, (job) => ({ ...job, parts: job.parts.filter((line) => line.id !== lineId) })),
    });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    if (unsentAdd) return;
    schedule(`part-remove:${lineId}`, async () => {
      await queueOp({ id: crypto.randomUUID(), kind: "part-remove", jobId, lineId, base: partBases.get(lineId) ?? previous });
      await flushFieldQueue();
      await persistLocal();
    }, -1);
  },

  completeJob: async (id, signature, signerName) => {
    await flushPending();
    const current = get().jobs.find((job) => job.id === id);
    if (!current?.startedAt || closedJob(current.status) || current.signature) return null;
    const now = new Date().toISOString();
    const needsPrice = unpricedPartCount(current.parts) > 0;
    const saved: Job = {
      ...current,
      status: needsPrice ? "pending" : "completed",
      signature,
      signerName: signerName.trim(),
      signedAt: now,
      completedAt: needsPrice ? null : now,
      taxPercent: needsPrice ? current.taxPercent : get().settings.taxPercent,
    };
    set({ jobs: mapJob(get().jobs, id, () => saved) });
    if (isDemo()) {
      saveDemoFromState();
      return saved;
    }
    await queueOp({ id: crypto.randomUUID(), kind: "signature", jobId: id, signature, signerName: signerName.trim() });
    try {
      await flushFieldQueue(true);
    } catch (error) {
      if (!isOfflineError(error)) set({ error: message(error) });
    }
    await persistLocal();
    return saved;
  },

  closeJob: (id) => {
    if (get().role === "tech") return;
    if (isDemo()) {
      const current = get().jobs.find((job) => job.id === id);
      if (!current || closedJob(current.status)) return;
      if (!current.signature || !current.signerName.trim()) {
        set({ error: "The customer has not signed yet." });
        return;
      }
      if (unpricedPartCount(current.parts) > 0) {
        set({ error: "Add the part prices before closing." });
        return;
      }
      const now = new Date().toISOString();
      set({
        error: null,
        jobs: mapJob(get().jobs, id, (job) => ({ ...job, status: "completed", completedAt: job.completedAt ?? now, taxPercent: get().settings.taxPercent })),
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    const current = get().jobs.find((job) => job.id === id);
    if (!current || closedJob(current.status)) return;
    if (!current.signature || !current.signerName.trim()) {
      set({ error: "The customer has not signed yet." });
      return;
    }
    if (unpricedPartCount(current.parts) > 0) {
      set({ error: "Add the part prices before closing." });
      return;
    }
    const now = new Date().toISOString();
    set({
      error: null,
      jobs: mapJob(get().jobs, id, (job) => ({ ...job, status: "completed", completedAt: job.completedAt ?? now, taxPercent: get().settings.taxPercent })),
    });
    void closeJobFn({ data: id }).catch(async (error) => {
      if (isOfflineError(error)) return;
      await get().refresh(true);
      set({ error: message(error) });
    });
  },

  reopenJob: (id) => {
    if (get().role === "tech") return;
    if (isDemo()) {
      set({
        jobs: mapJob(get().jobs, id, (job) => (job.status === "completed" ? { ...job, status: "pending", completedAt: null } : job)),
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    set({
      jobs: mapJob(get().jobs, id, (job) => (job.status === "completed" ? { ...job, status: "pending", completedAt: null } : job)),
    });
    void reopenJobFn({ data: id }).catch((error) => {
      if (!isOfflineError(error)) void get().refresh(true);
    });
  },

  assignJob: async (id, userId) => {
    if (get().role === "tech") throw new Error("Only an administrator or a dispatcher can link a person.");
    const current = get().jobs.find((job) => job.id === id);
    if (!current || (current.status !== "new" && current.status !== "pending")) {
      throw new Error("A closed invoice cannot be linked.");
    }
    const member = get().members.find((item) => item.userId === userId);
    if (!member) throw new Error("Choose a person on this shop.");
    const linked = { assignedUserId: member.userId, assignedName: member.name, linkedBy: actorCode(get()) };
    if (isDemo()) {
      set({ jobs: mapJob(get().jobs, id, (job) => ({ ...job, ...linked })), error: null });
      saveDemoFromState();
      return;
    }
    if (!browserOnline()) throw new Error("That needs a connection.");
    set({ jobs: mapJob(get().jobs, id, (job) => ({ ...job, ...linked })), error: null });
    try {
      await assignJobFn({ data: { id, userId: member.userId } });
    } catch (error) {
      await get().refresh(true);
      throw error instanceof Error ? error : new Error("Could not link that person.");
    }
  },

  deleteJob: (id) => {
    const current = get().jobs.find((job) => job.id === id);
    if (!current) return;
    if (closedJob(current.status)) {
      set({ error: "A closed invoice stays on the record. Void it instead." });
      return;
    }
    if (isDemo()) {
      set({ jobs: get().jobs.filter((job) => job.id !== id), error: null });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    set({ jobs: get().jobs.filter((job) => job.id !== id), error: null });
    void deleteJobFn({ data: id }).catch((error) => {
      set({ error: message(error) });
      if (!isOfflineError(error)) void get().refresh(true);
    });
  },

  voidJob: (id) => {
    const current = get().jobs.find((job) => job.id === id);
    if (!current || current.status !== "completed") {
      set({ error: "Only a closed invoice can be voided." });
      return;
    }
    if (get().role === "tech") return;
    set({ jobs: mapJob(get().jobs, id, (job) => ({ ...job, status: "void" })), error: null });
    if (isDemo()) {
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    void voidJobFn({ data: id }).catch((error) => {
      set({ error: message(error) });
      if (!isOfflineError(error)) void get().refresh(true);
    });
  },

  createPurchaseOrder: async (input) => {
    if (isDemo()) {
      const state = get();
      const number = state.settings.nextPo;
      const now = new Date().toISOString();
      const po: PurchaseOrder = {
        id: crypto.randomUUID(),
        number,
        creatorInitials: actorCode(state),
        description: input.description,
        price: input.price,
        cost: input.cost,
        markup: input.markup,
        status: "open",
        jobId: input.jobId,
        createdAt: now,
        log: [{ id: crypto.randomUUID(), person: "Demo", initials: "DM", action: "Created", at: now }],
      };
      set({
        purchaseOrders: [po, ...state.purchaseOrders],
        settings: { ...state.settings, nextPo: number + 1 },
        error: null,
        offline: true,
      });
      saveDemoFromState();
      return po;
    }
    if (browserOnline()) {
      try {
        const po = await createPurchaseOrderFn({ data: input });
        set((state) => ({
          purchaseOrders: [po, ...state.purchaseOrders.filter((item) => item.id !== po.id)],
          settings: { ...state.settings, nextPo: Math.max(state.settings.nextPo, po.number + 1) },
          error: null,
          offline: false,
        }));
        return po;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
      }
    }
    const state = get();
    if (!state.userId || !state.shopId) throw new Error("That needs a connection.");
    const initials = state.shortCode || personInitials(state.userName, state.userEmail);
    const number = await takeLocalNumber(state.userId, state.shopId, "po");
    const po: PurchaseOrder = {
      id: crypto.randomUUID(),
      number,
      creatorInitials: initials,
      description: input.description,
      price: input.price,
      cost: input.cost,
      markup: input.markup,
      status: "open",
      jobId: input.jobId,
      createdAt: new Date().toISOString(),
    };
    set({ purchaseOrders: [po, ...state.purchaseOrders], offline: true, error: null });
    await queueOp({ id: crypto.randomUUID(), kind: "po-create", jobId: input.jobId ?? "", po });
    await flushFieldQueue();
    await persistLocal();
    return po;
  },

  savePurchaseOrder: async (po) => {
    if (isDemo()) {
      const log = [
        { id: crypto.randomUUID(), person: "Demo", initials: "DM", action: "Updated" as const, at: new Date().toISOString() },
        ...(po.log ?? []),
      ];
      set((state) => ({
        purchaseOrders: state.purchaseOrders.map((item) => (item.id === po.id ? { ...po, log } : item)),
        error: null,
      }));
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    await savePurchaseOrderFn({ data: po });
    const who = get();
    const log = [
      {
        id: crypto.randomUUID(),
        person: who.userName.trim() || actorCode(who),
        initials: actorCode(who),
        action: "Updated" as const,
        at: new Date().toISOString(),
      },
      ...(po.log ?? []),
    ];
    set((state) => ({
      purchaseOrders: state.purchaseOrders.map((item) => (item.id === po.id ? { ...po, log } : item)),
      error: null,
    }));
  },

  restoreBackup: async (backup) => {
    if (isDemo()) throw new Error("A demo can't load a shop backup.");
    if (!needOnline()) return;
    const board = await restoreBackupFn({ data: backup });
    set(applyBoard(board));
  },

  readBackup: async () => {
    if (isDemo()) {
      const state = get();
      const decisions: BackupDecision[] = state.decisions.map((decision) => ({
        ...decision,
        payload: "",
        createdAt: new Date().toISOString(),
      }));
      return buildBackup(state.settings, state.jobs, state.purchaseOrders, state.companies, state.partsOrders, decisions);
    }
    if (!needOnline()) throw new Error("A full backup needs a connection.");
    return readBackupFn();
  },

  resetInvite: async () => {
    if (isDemo()) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const inviteCode = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
      set({ inviteCode });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    const board = await resetInviteFn();
    set(applyBoard(board));
  },

  removeMember: async (userId) => {
    if (isDemo()) {
      const state = get();
      const error = removeAccessError(state.userId, state.members, userId);
      if (error) throw new Error(error);
      set({ members: state.members.filter((member) => member.userId !== userId) });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    const board = await removeMemberFn({ data: userId });
    set(applyBoard(board));
  },

  setMemberRole: async (userId, role) => {
    if (isDemo()) {
      const state = get();
      const error = roleChangeError(state.userId, state.members, userId, role);
      if (error) throw new Error(error);
      set({ members: state.members.map((member) => (member.userId === userId ? { ...member, role } : member)) });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    const board = await setMemberRoleFn({ data: { userId, role } });
    set(applyBoard(board));
  },

  setLoginPassword: async (userId, password) => {
    const problem = passwordError(password);
    if (problem) throw new Error(problem);
    if (isDemo()) throw new Error("The demo does not save passwords.");
    if (!needOnline()) throw new Error("That needs a connection.");
    const board = await setLoginPasswordFn({ data: { userId, password } });
    set(applyBoard(board));
  },


  addNonBillable: async (day, hours, description) => {
    const state = get();
    const entry: NonBillable = {
      id: crypto.randomUUID(),
      userId: state.userId,
      day,
      hours,
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    if (isDemo() || !browserOnline()) {
      set({ nonBillable: [...(state.nonBillable || []).filter((e) => !(e.userId === state.userId && e.day === day)), entry] });
      if (isDemo()) saveDemoFromState();
      else void queueOp({ id: crypto.randomUUID(), kind: "non-billable", day, hours, description }).then(() => persistLocal());
      return;
    }
    await saveNonBillableFn({ data: { day, hours, description } });
    try {
      const list = await listNonBillableFn();
      set({ nonBillable: list });
    } catch {}
  },

  updateNonBillable: async (id, hours, description) => {
    if (isDemo()) {
      set({
        nonBillable: (get().nonBillable || []).map((entry) =>
          entry.id === id ? { ...entry, hours, description: description.trim() } : entry
        ),
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    await updateNonBillableFn({ data: { id, hours, description } });
    try {
      const list = await listNonBillableFn();
      set({ nonBillable: list });
    } catch {}
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    settings.laborRate = Math.max(0, settings.laborRate);
    settings.taxPercent = Math.min(100, Math.max(0, settings.taxPercent));
    settings.docPrefix = settings.docPrefix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const jobs = get().jobs.map((job) =>
      job.status === "new" || job.status === "pending" ? { ...job, taxPercent: settings.taxPercent } : job,
    );
    if (isDemo()) {
      setActivePrefix(settings.docPrefix);
      set({ settings, jobs });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    setActivePrefix(settings.docPrefix);
    set({ settings, jobs });
    schedule("settings", async () => {
      const current = useShop.getState().settings;
      await saveSettings({
        data: {
          shopName: current.shopName,
          shopPhone: current.shopPhone,
          shopEmail: current.shopEmail,
          laborRate: current.laborRate,
          taxPercent: current.taxPercent,
          docPrefix: current.docPrefix,
        },
      });
    });
  },

  setMemberCode: async (userId, code) => {
    if (isDemo()) {
      const next = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
      if (next.length < 2) throw new Error("Use at least 2 letters.");
      set({
        members: get().members.map((member) => (member.userId === userId ? { ...member, shortCode: next } : member)),
        shortCode: userId === "demo" ? next : get().shortCode,
      });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) return;
    const board = await setMemberCodeFn({ data: { userId, code } });
    set(applyBoard(board));
  },

  resolveDecision: async (id, choice) => {
    if (isDemo()) {
      set({ decisions: get().decisions.map((item) => (item.id === id ? { ...item, status: choice } : item)) });
      saveDemoFromState();
      return;
    }
    if (!needOnline()) throw new Error("That needs a connection.");
    const board = await resolveDecisionFn({ data: { id, choice } });
    set(applyBoard(board));
  },

  clearSession: () => {
    set({
      jobs: [],
      purchaseOrders: [],
      companies: [],
      partsOrders: [],
      members: [],
      decisions: [],
      conflicts: [],
      pendingSync: 0,
      inviteCode: "",
      error: null,
    });
  },

  keepMine: async (conflictId) => {
    if (isDemo()) return;
    const conflicts = mineConflicts(await readConflicts());
    const conflict = conflicts.find((item) => item.id === conflictId);
    if (!conflict?.canKeep) return;
    const queue = await readQueue();
    await writeQueue(queue.map((op) => (op.id === conflict.opId ? { ...op, force: true } : op)));
    await writeMineConflicts(conflicts.filter((item) => item.id !== conflictId));
    await flushFieldQueue();
    await get().refresh(true);
  },

  useShopCopy: async (conflictId) => {
    if (isDemo()) return;
    const conflicts = mineConflicts(await readConflicts());
    const conflict = conflicts.find((item) => item.id === conflictId);
    if (!conflict) return;
    await dismissDecisionFn({ data: conflict.opId }).catch(() => undefined);
    await writeQueue((await readQueue()).filter((op) => op.id !== conflict.opId));
    await writeMineConflicts(conflicts.filter((item) => item.id !== conflictId));
    if (conflict.field === "notes") noteBases.delete(conflict.jobId);
    await get().refresh(true);
  },
}));
