import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { claimFirstOwner, createCredentialUser, setCredentialPassword } from "@/lib/auth/shop-login.server";
import { getSql, withTransaction } from "@/lib/db";
import { buildBackup, parseBackup, type BackupDecision, type ShopBackup } from "@/lib/shop/backup";
import { parseRole, removeAccessError, roleChangeError } from "@/lib/shop/access";
import { laborRateAfterDecision, partMoneyAfterDecision } from "@/lib/shop/decision-apply";
import { canAttachLine, unchangedWriteConflict, type WriteResult } from "@/lib/shop/line-guard";
import { duplicateOrderNumber, insertPartsOrder } from "@/lib/shop/parts-order-write";
import { namePrefix, nextShortCode, personInitials, lineCode } from "@/lib/shop/prefix";
import { companyBooks, type Books, type Frame } from "@/lib/shop/books";
import { pmBooks, type PmBooks } from "@/lib/shop/pm-due";
import { MAX_HOURS, MAX_MONEY, MAX_NOTE, MAX_QTY, MAX_RATE, clampNumber, cleanText } from "@/lib/shop/fields";
import {
  emailField,
  hoursField,
  moneyField,
  markupField,
  phoneField,
  qtyField,
  rateField,
  recordId,
  signatureField,
  signerNameField,
  stateField,
  taxField,
  zipField,
} from "@/lib/shop/server-validate";
import {
  orderTypeOf,
  pmPlanOf,
  pmPrice,
  pmChecksOf,
  partsStatusOf,
  paymentDetailOf,
  paymentTypeOf,
  type Company,
  type DocLog,
  type Job,
  jobStatusOf,
  type JobStatus,
  type LaborLine,
  type NewCompanyInput,
  type PmPlan,
  type PmChecks,
  type NewJobInput,
  type NewPartsOrderInput,
  type NewPoInput,
  type OrderType,
  type PartLine,
  type PartsOrder,
  type PartsOrderLine,
  type PurchaseOrder,
  type DecisionReport,
  type ShopDecision,
} from "@/lib/shop/types";

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown, max: number): string {
  return cleanText(value, max);
}

function iso(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function optionalId(value: unknown): string | null {
  const id = text(value, 80);
  return id ? recordId(id, "Record") : null;
}

export type ShopRole = "owner" | "dispatcher" | "tech";

export type ShopMember = {
  userId: string;
  name: string;
  email: string;
  role: ShopRole;
  shortCode: string;
};

export type ShopBoard = {
  shop: {
    id: string;
    shopName: string;
    shopPhone: string;
    shopEmail: string;
    laborRate: number;
    taxPercent: number;
    nextNumber: number;
    nextPo: number;
    inviteCode: string;
    docPrefix: string;
  } | null;
  role: ShopRole;
  shortCode: string;
  members: ShopMember[];
  jobs: Job[];
  purchaseOrders: PurchaseOrder[];
  companies: Company[];
  partsOrders: PartsOrder[];
  decisions: ShopDecision[];
};

type ShopRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  labor_rate: unknown;
  tax_percent: unknown;
  next_number: unknown;
  next_po: unknown;
  invite_code: string;
  doc_prefix: string;
  samples_version: unknown;
};

function inviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

async function ensureSchema(): Promise<void> {
  const flag = globalThis as typeof globalThis & { __baySchema17?: Promise<void> };
  flag.__baySchema17 ??= (async () => {
    const sql = await getSql();
    await sql`alter table jobs add column if not exists signer_name text not null default ''`;
    await sql`alter table jobs add column if not exists street text not null default ''`;
    await sql`alter table jobs add column if not exists city text not null default ''`;
    await sql`alter table jobs add column if not exists state text not null default ''`;
    await sql`alter table jobs add column if not exists zip text not null default ''`;
    await sql`alter table jobs add column if not exists contact_phone text not null default ''`;
    await sql`alter table jobs add column if not exists truck_make text not null default ''`;
    await sql`alter table jobs add column if not exists truck_model text not null default ''`;
    await sql`alter table jobs add column if not exists truck_serial text not null default ''`;
    await sql`alter table jobs add column if not exists truck_sub_id text not null default ''`;
    await sql`alter table jobs add column if not exists truck_mast text not null default ''`;
    await sql`alter table jobs add column if not exists truck_engine_make text not null default ''`;
    await sql`alter table jobs add column if not exists truck_engine_size text not null default ''`;
    await sql`alter table jobs add column if not exists work_order_type text not null default 'repair'`;
    await sql`alter table jobs add column if not exists pm_plan text`;
    await sql`alter table jobs add column if not exists pm_checks text not null default '{}'`;
    await sql`alter table shops add column if not exists next_po integer not null default 1050`;
    await sql`alter table shops add column if not exists samples_ready boolean not null default false`;
    await sql`alter table shops add column if not exists samples_version integer not null default 0`;
    await sql`alter table parts_orders add column if not exists order_status text not null default 'not_ordered'`;
    await sql`alter table companies add column if not exists city text not null default ''`;
    await sql`alter table parts_orders add column if not exists city text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_make text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_model text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_serial text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_sub_id text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_mast text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_engine_make text not null default ''`;
    await sql`alter table parts_orders add column if not exists truck_engine_size text not null default ''`;
    await sql`alter table jobs add column if not exists qb_sent_at timestamptz`;
    await sql`alter table jobs add column if not exists qb_sent_hash text`;
    await sql`alter table jobs add column if not exists paid_at timestamptz`;
    await sql`alter table parts_orders add column if not exists qb_sent_at timestamptz`;
    await sql`alter table parts_orders add column if not exists qb_sent_hash text`;
    await sql`alter table parts_orders add column if not exists paid_at timestamptz`;
    await sql`alter table shop_members add column if not exists role text not null default 'tech'`;
    await sql`
      update shop_members set role = 'owner'
      where (shop_id, user_id) in (
        select shop_id, min(user_id) from shop_members
        group by shop_id
        having count(*) = 1
      )
      and shop_id not in (select shop_id from shop_members where role = 'owner')
    `;
    await sql`alter table shops add column if not exists doc_prefix text not null default ''`;
    await sql`alter table jobs add column if not exists creator_initials text not null default ''`;
    await sql`alter table jobs add column if not exists assigned_user_id text not null default ''`;
    await sql`alter table jobs add column if not exists assigned_name text not null default ''`;
    await sql`alter table purchase_orders add column if not exists creator_initials text not null default ''`;
    await sql`alter table jobs drop constraint if exists jobs_shop_id_number_key`;
    await sql`alter table purchase_orders drop constraint if exists purchase_orders_shop_id_number_key`;
    await sql`create unique index if not exists jobs_shop_initials_number_idx on jobs (shop_id, creator_initials, number)`;
    await sql`create unique index if not exists purchase_orders_shop_initials_number_idx on purchase_orders (shop_id, creator_initials, number)`;
    await sql`
      create table if not exists invite_attempts (
        user_id text primary key,
        failures integer not null default 0,
        locked_until timestamptz
      )
    `;
    await sql`alter table shop_members add column if not exists short_code text not null default ''`;
    await sql`alter table labor_lines add column if not exists added_by text not null default ''`;
    await sql`alter table labor_lines add column if not exists added_at timestamptz`;
    await sql`alter table labor_lines add column if not exists warranty boolean not null default false`;
    await sql`alter table labor_lines add column if not exists after_hours boolean not null default false`;
    await sql`alter table labor_lines add column if not exists status text not null default ''`;
    await sql`alter table part_lines add column if not exists added_by text not null default ''`;
    await sql`alter table part_lines add column if not exists no_charge boolean not null default false`;
    await sql`alter table part_lines add column if not exists taxable boolean not null default true`;
    await sql`alter table jobs add column if not exists pm_price double precision not null default 0`;
    await sql`alter table jobs add column if not exists linked_by text not null default ''`;
    await sql`alter table parts_orders add column if not exists creator_initials text not null default ''`;
    await sql`alter table parts_orders add column if not exists supplier text not null default ''`;
    await sql`alter table parts_order_lines add column if not exists supplier text not null default ''`;
    await sql`
      create table if not exists shop_decisions (
        id text primary key,
        shop_id text not null references shops (id) on delete cascade,
        user_id text not null,
        person text not null default '',
        doc_kind text not null,
        doc_id text not null,
        doc_label text not null default '',
        place text not null,
        summary text not null,
        phone_text text not null default '',
        shop_text text not null default '',
        op_id text not null default '',
        payload text not null default '',
        allow_phone boolean not null default false,
        status text not null default 'open',
        created_at timestamptz not null default now()
      )
    `;
    await sql`create index if not exists shop_decisions_shop_idx on shop_decisions (shop_id, status, created_at desc)`;
    await sql`create unique index if not exists shop_decisions_op_idx on shop_decisions (shop_id, op_id) where op_id <> ''`;
    await sql`alter table purchase_orders add column if not exists cost numeric not null default 0`;
    await sql`alter table purchase_orders add column if not exists markup numeric not null default 0`;
    await sql`alter table parts_order_lines add column if not exists cost numeric not null default 0`;
    await sql`alter table parts_order_lines add column if not exists markup numeric not null default 0`;
    await sql`
      create table if not exists doc_log (
        id text primary key,
        shop_id text not null references shops (id) on delete cascade,
        doc_kind text not null,
        doc_id text not null,
        user_id text not null default '',
        person text not null default '',
        initials text not null default '',
        action text not null default 'Updated',
        created_at timestamptz not null default now()
      )
    `;
    await sql`create index if not exists doc_log_doc_idx on doc_log (shop_id, doc_kind, doc_id, created_at desc)`;

    await sql`
      create table if not exists non_billable (
        id text primary key,
        shop_id text not null references shops (id) on delete cascade,
        user_id text not null,
        day text not null,
        hours double precision not null default 0,
        description text not null default '',
        created_at timestamptz not null default now(),
        unique (shop_id, user_id, day)
      )
    `;
    await sql`create index if not exists non_billable_shop_day_idx on non_billable (shop_id, day)`;
    await sql`
      create table if not exists login_attempts (
        ip text primary key,
        failures integer not null default 0,
        locked_until timestamptz
      )
    `;
  })().catch((error) => {
    flag.__baySchema17 = undefined;
    throw error;
  });
  return flag.__baySchema17;
}

async function actorCode(shopId: string, userId: string): Promise<string> {
  const sql = await getSql();
  const rows = await sql<{ short_code: string | null }>`
    select short_code from shop_members where shop_id = ${shopId} and user_id = ${userId}
  `;
  return lineCode(rows[0]?.short_code);
}

async function writeDocLog(shopId: string, userId: string, kind: "po" | "parts", docId: string, action: "Created" | "Updated"): Promise<void> {
  const sql = await getSql();
  const person = text(await personName(shopId, userId), 80);
  const initials = await actorCode(shopId, userId);
  await sql`
    insert into doc_log (id, shop_id, doc_kind, doc_id, user_id, person, initials, action)
    values (${crypto.randomUUID()}, ${shopId}, ${kind}, ${docId}, ${userId}, ${person}, ${initials}, ${action})
  `;
}

async function logsFor(shopId: string, kind: "po" | "parts"): Promise<Map<string, DocLog[]>> {
  const sql = await getSql();
  const rows = await sql<Record<string, unknown>>`
    select id, doc_id, person, initials, action, created_at
    from doc_log
    where shop_id = ${shopId} and doc_kind = ${kind}
    order by created_at desc
    limit 2000
  `;
  const map = new Map<string, DocLog[]>();
  for (const row of rows) {
    const docId = String(row.doc_id ?? "");
    const list = map.get(docId) ?? [];
    if (list.length >= 30) continue;
    list.push({
      id: String(row.id),
      person: text(row.person, 80),
      initials: lineCode(String(row.initials ?? "")),
      action: row.action === "Created" ? "Created" : "Updated",
      at: iso(row.created_at) ?? new Date().toISOString(),
    });
    map.set(docId, list);
  }
  return map;
}

function roleOf(value: unknown): ShopRole {
  return parseRole(value);
}

async function openJob(sql: Awaited<ReturnType<typeof getSql>>, shopId: string, jobId: string) {
  const rows = await sql<{ status: string; started_at: unknown }>`
    select status, started_at from jobs where id = ${jobId} and shop_id = ${shopId}
  `;
  if (!rows[0]) return null;
  return { status: String(rows[0].status), started: rows[0].started_at != null };
}

function roleRank(role: ShopRole): number {
  if (role === "owner") return 0;
  if (role === "dispatcher") return 1;
  return 2;
}

async function membershipFor(userId: string): Promise<{ shopId: string; role: ShopRole } | null> {
  await ensureSchema();
  const sql = await getSql();
  const rows = await sql<{ shop_id: string; role: string }>`
    select shop_id, role from shop_members where user_id = ${userId} limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  return { shopId: row.shop_id, role: roleOf(row.role) };
}

async function shopIdFor(userId: string): Promise<string | null> {
  return (await membershipFor(userId))?.shopId ?? null;
}

async function requireShop(userId: string): Promise<string> {
  const shopId = await shopIdFor(userId);
  if (!shopId) throw new Error("Join a shop first.");
  return shopId;
}

async function requireEditor(userId: string): Promise<string> {
  const member = await membershipFor(userId);
  if (!member) throw new Error("Join a shop first.");
  if (member.role === "tech") throw new Error("Only an administrator or a dispatcher can do that.");
  return member.shopId;
}

async function requireOwner(userId: string): Promise<string> {
  const member = await membershipFor(userId);
  if (!member) throw new Error("Join a shop first.");
  if (member.role !== "owner") throw new Error("Only an administrator can do that.");
  return member.shopId;
}

function emptyBoard(): ShopBoard {
  return { shop: null, role: "tech", shortCode: "", members: [], jobs: [], purchaseOrders: [], companies: [], partsOrders: [], decisions: [] };
}

async function loadBoard(shopId: string, userId: string): Promise<ShopBoard> {
  await ensureSchema();
  const sql = await getSql();
  const shops = await sql<ShopRow>`
    select id, name, phone, email, labor_rate, tax_percent, next_number, next_po, invite_code, doc_prefix, samples_version
    from shops where id = ${shopId}
  `;
  const shop = shops[0];
  if (!shop) return emptyBoard();
  await ensureShortCodes(shopId);
  if (num(shop.samples_version) < 6) {
    await sql`update shops set samples_ready = true, samples_version = 6 where id = ${shopId}`;
  }
  const jobRows = await sql<Record<string, unknown>>`
    select id, number, customer_name, company, phone, email, street, city, state, zip, contact_phone,
           truck_make, truck_model, truck_serial, truck_sub_id, truck_mast, truck_engine_make,
           truck_engine_size, work_order_type, pm_plan, pm_checks, pm_price, description, work_notes, status,
           created_at, started_at, completed_at, tax_percent, signature, signer_name, signed_at, qb_sent_at,
           qb_sent_hash, paid_at, creator_initials, assigned_user_id, assigned_name, linked_by
    from jobs where shop_id = ${shopId}
    order by created_at desc
  `;
  const laborRows = await sql<Record<string, unknown>>`
    select l.id, l.job_id, l.description, l.hours, l.rate, l.added_by, l.added_at, l.warranty, l.after_hours, l.status
    from labor_lines l
    join jobs j on j.id = l.job_id
    where j.shop_id = ${shopId}
    order by l.position
  `;
  const partRows = await sql<Record<string, unknown>>`
    select p.id, p.job_id, p.part_number, p.description, p.qty, p.price, p.added_by, p.no_charge, p.taxable
    from part_lines p
    join jobs j on j.id = p.job_id
    where j.shop_id = ${shopId}
    order by p.position
  `;
  const labor = new Map<string, LaborLine[]>();
  for (const row of laborRows) {
    const list = labor.get(String(row.job_id)) ?? [];
    list.push({
      id: String(row.id),
      description: String(row.description ?? ""),
      hours: num(row.hours),
      rate: num(row.rate),
      addedBy: lineCode(String(row.added_by ?? "")),
      addedAt: iso(row.added_at) ?? undefined,
      warranty: row.warranty === true || row.warranty === 1 || row.warranty === "t",
      afterHours: row.after_hours === true || row.after_hours === 1 || row.after_hours === "t",
      status: (["return", "parts", "approval", "completed"].includes(String(row.status)) ? String(row.status) : undefined) as LaborLine["status"],
    });
    labor.set(String(row.job_id), list);
  }
  const parts = new Map<string, PartLine[]>();
  for (const row of partRows) {
    const list = parts.get(String(row.job_id)) ?? [];
    list.push({
      id: String(row.id),
      partNumber: String(row.part_number ?? ""),
      description: String(row.description ?? ""),
      qty: num(row.qty),
      price: num(row.price),
      addedBy: lineCode(String(row.added_by ?? "")),
      noCharge: row.no_charge === true || row.no_charge === "t" || row.no_charge === "true" || row.no_charge === 1,
      taxable: !(row.taxable === false || row.taxable === "f" || row.taxable === "false" || row.taxable === 0),
    });
    parts.set(String(row.job_id), list);
  }
  const jobs: Job[] = jobRows.map((row) => {
    const status = jobStatusOf(row.status);
    return {
      id: String(row.id),
      number: num(row.number),
      creatorInitials: String(row.creator_initials ?? "").toUpperCase(),
      customerName: String(row.customer_name ?? ""),
      company: String(row.company ?? ""),
      phone: String(row.phone ?? ""),
      email: String(row.email ?? ""),
      street: String(row.street ?? ""),
      city: String(row.city ?? ""),
      state: String(row.state ?? ""),
      zip: String(row.zip ?? ""),
      contactPhone: String(row.contact_phone ?? ""),
      truckMake: String(row.truck_make ?? ""),
      truckModel: String(row.truck_model ?? ""),
      truckSerial: String(row.truck_serial ?? ""),
      truckSubId: String(row.truck_sub_id ?? ""),
      truckMast: String(row.truck_mast ?? ""),
      truckEngineMake: String(row.truck_engine_make ?? ""),
      truckEngineSize: String(row.truck_engine_size ?? ""),
      orderType: orderTypeOf(row.work_order_type),
      pmPlan: pmPlanOf(row.pm_plan),
      pmAmount: num(row.pm_price),
      pmChecks: pmChecksOf(row.pm_checks),
      description: String(row.description ?? ""),
      workNotes: String(row.work_notes ?? ""),
      status,
      createdAt: iso(row.created_at) ?? new Date().toISOString(),
      startedAt: iso(row.started_at),
      completedAt: iso(row.completed_at),
      labor: labor.get(String(row.id)) ?? [],
      parts: parts.get(String(row.id)) ?? [],
      taxPercent: num(row.tax_percent),
      signature: row.signature == null ? null : String(row.signature),
      signerName: String(row.signer_name ?? ""),
      signedAt: iso(row.signed_at),
      qbSentAt: iso(row.qb_sent_at),
      qbSentHash: row.qb_sent_hash == null ? null : String(row.qb_sent_hash),
      paidAt: iso(row.paid_at),
      assignedUserId: String(row.assigned_user_id ?? ""),
      assignedName: String(row.assigned_name ?? ""),
      linkedBy: String(row.linked_by ?? ""),
    };
  });
  const member = await membershipFor(userId);
  const role = member?.shopId === shopId ? member.role : "tech";
  const members = role === "owner" || role === "dispatcher" ? await loadMembers(shopId) : [];
  const mine = await sql<{ short_code: string | null }>`
    select short_code from shop_members where shop_id = ${shopId} and user_id = ${userId}
  `;
  const decisions = await loadDecisions(shopId, userId, role === "owner");
  return {
    shop: {
      id: shop.id,
      shopName: shop.name,
      shopPhone: shop.phone,
      shopEmail: shop.email,
      laborRate: num(shop.labor_rate) || 135,
      taxPercent: num(shop.tax_percent),
      nextNumber: num(shop.next_number) || 1001,
      nextPo: num(shop.next_po) || 1050,
      inviteCode: shop.invite_code,
      docPrefix: String(shop.doc_prefix ?? "") || namePrefix(String(shop.name ?? "")),
    },
    role,
    shortCode: String(mine[0]?.short_code ?? "").trim().toUpperCase(),
    members,
    jobs,
    purchaseOrders: await loadPurchaseOrders(shopId),
    companies: await loadCompanies(shopId).catch(() => []),
    partsOrders: await loadPartsOrders(shopId).catch(() => []),
    decisions,
  };
}

async function ensureShortCodes(shopId: string): Promise<void> {
  const sql = await getSql();
  const rows = await sql<{ user_id: string; short_code: string | null; name: string | null; email: string | null }>`
    select m.user_id, m.short_code, u.name, u.email
    from shop_members m
    left join "user" u on u.id = m.user_id
    where m.shop_id = ${shopId}
  `;
  const used = rows.map((row) => String(row.short_code ?? "").trim().toUpperCase()).filter(Boolean);
  for (const row of rows) {
    if (String(row.short_code ?? "").trim()) continue;
    const code = nextShortCode(String(row.name ?? ""), String(row.email ?? ""), used);
    used.push(code);
    await sql`update shop_members set short_code = ${code} where shop_id = ${shopId} and user_id = ${row.user_id}`;
  }
}

async function loadMembers(shopId: string): Promise<ShopMember[]> {
  const sql = await getSql();
  const rows = await sql<{ user_id: string; role: string; name: string | null; email: string | null; short_code: string | null }>`
    select m.user_id, m.role, m.short_code, u.name, u.email
    from shop_members m
    left join "user" u on u.id = m.user_id
    where m.shop_id = ${shopId}
  `;
  return rows
    .map((row) => ({
      userId: row.user_id,
      name: String(row.name ?? "").trim(),
      email: String(row.email ?? "").trim(),
      role: roleOf(row.role),
      shortCode: String(row.short_code ?? "").trim().toUpperCase() || personInitials(String(row.name ?? ""), String(row.email ?? "")),
    }))
    .sort((a, b) => roleRank(a.role) - roleRank(b.role) || a.name.localeCompare(b.name));
}

async function loadDecisions(shopId: string, userId: string, owner: boolean): Promise<ShopDecision[]> {
  const sql = await getSql();
  const rows = await sql<Record<string, unknown>>`
    select id, user_id, person, doc_kind, doc_id, doc_label, place, summary, phone_text, shop_text, allow_phone, status, op_id
    from shop_decisions
    where shop_id = ${shopId} and status = 'open' and (${owner} or user_id = ${userId})
    order by created_at desc
  `;
  return rows.map(decisionOf);
}

function decisionOf(row: Record<string, unknown>): ShopDecision {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? ""),
    person: String(row.person ?? ""),
    docKind: row.doc_kind === "po" ? "po" : "job",
    docId: String(row.doc_id ?? ""),
    docLabel: String(row.doc_label ?? ""),
    place: String(row.place ?? ""),
    summary: String(row.summary ?? ""),
    phoneText: String(row.phone_text ?? ""),
    shopText: String(row.shop_text ?? ""),
    status: row.status === "phone" || row.status === "shop" || row.status === "done" ? row.status : "open",
    allowPhone: row.allow_phone === true || row.allow_phone === 1 || row.allow_phone === "t" || row.allow_phone === "true",
    opId: String(row.op_id ?? ""),
  };
}

async function personName(shopId: string, userId: string): Promise<string> {
  const sql = await getSql();
  const rows = await sql<{ person: string | null }>`
    select coalesce(nullif(u.name, ''), nullif(m.short_code, ''), 'Someone') as person
    from shop_members m
    left join "user" u on u.id = m.user_id
    where m.shop_id = ${shopId} and m.user_id = ${userId}
  `;
  return String(rows[0]?.person ?? "Someone");
}

async function assignedPerson(shopId: string, userId: string): Promise<{ userId: string; name: string }> {
  const id = text(userId, 80);
  if (!id) return { userId: "", name: "" };
  const sql = await getSql();
  const rows = await sql<{ user_id: string; name: string | null }>`
    select m.user_id, coalesce(nullif(u.name, ''), nullif(m.short_code, ''), '') as name
    from shop_members m
    left join "user" u on u.id = m.user_id
    where m.shop_id = ${shopId} and m.user_id = ${id}
  `;
  if (!rows[0]) return { userId: "", name: "" };
  return { userId: rows[0].user_id, name: text(rows[0].name, 80) };
}

async function noteNumberChange(
  shopId: string,
  userId: string,
  docKind: "job" | "po",
  docId: string,
  initials: string,
  requested: number,
  saved: number,
): Promise<void> {
  if (requested === saved) return;
  const sql = await getSql();
  const person = await personName(shopId, userId);
  const from = `${initials}-${requested}`;
  const to = `${initials}-${saved}`;
  await sql`
    insert into shop_decisions (
      id, shop_id, user_id, person, doc_kind, doc_id, doc_label, place, summary, phone_text, shop_text, allow_phone
    ) values (
      ${crypto.randomUUID()}, ${shopId}, ${userId}, ${person}, ${docKind}, ${docId}, ${to}, 'Number',
      ${`${from} was already used. Saved as ${to}.`}, ${from}, ${to}, false
    )
  `;
}

async function loadCompanies(shopId: string): Promise<Company[]> {
  const sql = await getSql();
  const rows = await sql<Record<string, unknown>>`
    select id, name, phone, email, street, city, state, zip, contact_name, contact_phone, created_at
    from companies where shop_id = ${shopId} order by name
  `;
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    street: String(row.street ?? ""),
    city: String(row.city ?? ""),
    state: String(row.state ?? ""),
    zip: String(row.zip ?? ""),
    contactName: String(row.contact_name ?? ""),
    contactPhone: String(row.contact_phone ?? ""),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
  }));
}

async function loadPurchaseOrders(shopId: string): Promise<PurchaseOrder[]> {
  const sql = await getSql();
  const logs = await logsFor(shopId, "po");
  const rows = await sql<Record<string, unknown>>`
    select id, number, creator_initials, description, price, cost, markup, status, job_id, created_at
    from purchase_orders where shop_id = ${shopId} order by created_at desc
  `;
  return rows.map((row) => ({
    id: String(row.id),
    number: num(row.number),
    creatorInitials: String(row.creator_initials ?? "").toUpperCase(),
    description: String(row.description ?? ""),
    price: num(row.price),
    cost: num(row.cost),
    markup: num(row.markup),
    status: row.status === "closed" ? "closed" : "open",
    jobId: row.job_id == null ? null : String(row.job_id),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    log: logs.get(String(row.id)) ?? [],
  }));
}

async function loadPartsOrders(shopId: string): Promise<PartsOrder[]> {
  const sql = await getSql();
  const logs = await logsFor(shopId, "parts");
  const rows = await sql<Record<string, unknown>>`
    select id, number, company_name, phone, email, street, city, state, zip, contact_name, contact_phone,
           truck_make, truck_model, truck_serial, truck_sub_id, truck_mast, truck_engine_make, truck_engine_size,
           part_description, part_number, part_price, payment_type, payment_detail, order_status, created_at,
           qb_sent_at, qb_sent_hash, paid_at, creator_initials
    from parts_orders where shop_id = ${shopId} order by created_at desc
  `;
  const lines = await sql<Record<string, unknown>>`
    select lines.id, lines.parts_order_id, lines.part_number, lines.description, lines.qty, lines.price, lines.cost, lines.markup, lines.supplier
    from parts_order_lines lines
    join parts_orders orders on orders.id = lines.parts_order_id
    where orders.shop_id = ${shopId}
    order by lines.position
  `;
  const grouped = new Map<string, PartsOrderLine[]>();
  for (const line of lines) {
    const list = grouped.get(String(line.parts_order_id)) ?? [];
    list.push({
      id: String(line.id),
      partNumber: String(line.part_number ?? ""),
      description: String(line.description ?? ""),
      qty: num(line.qty) || 1,
      price: num(line.price),
      cost: num(line.cost),
      markup: num(line.markup),
      supplier: String(line.supplier ?? ""),
    });
    grouped.set(String(line.parts_order_id), list);
  }
  return rows.map((row) => ({
    id: String(row.id),
    number: num(row.number),
    companyName: String(row.company_name ?? ""),
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    street: String(row.street ?? ""),
    city: String(row.city ?? ""),
    state: String(row.state ?? ""),
    zip: String(row.zip ?? ""),
    contactName: String(row.contact_name ?? ""),
    contactPhone: String(row.contact_phone ?? ""),
    truckMake: String(row.truck_make ?? ""),
    truckModel: String(row.truck_model ?? ""),
    truckSerial: String(row.truck_serial ?? ""),
    truckSubId: String(row.truck_sub_id ?? ""),
    truckMast: String(row.truck_mast ?? ""),
    truckEngineMake: String(row.truck_engine_make ?? ""),
    truckEngineSize: String(row.truck_engine_size ?? ""),
    lines: grouped.get(String(row.id)) ?? [
      {
        id: `${row.id}-line`,
        partNumber: String(row.part_number ?? ""),
        description: String(row.part_description ?? ""),
        qty: 1,
        price: num(row.part_price),
        cost: num(row.part_price),
        markup: 0,
        supplier: "",
      },
    ],
    paymentType: paymentTypeOf(row.payment_type),
    paymentDetail: paymentDetailOf(row.payment_detail),
    status: partsStatusOf(row.order_status),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    qbSentAt: iso(row.qb_sent_at),
    qbSentHash: row.qb_sent_hash == null ? null : String(row.qb_sent_hash),
    paidAt: iso(row.paid_at),
    creatorInitials: String(row.creator_initials ?? "").toUpperCase(),
    log: logs.get(String(row.id)) ?? [],
  }));
}

function jobDetails(input: Partial<NewJobInput> | null | undefined, strict = false) {
  return {
    street: text(input?.street, 160),
    city: text(input?.city, 80),
    state: stateField(input?.state),
    zip: zipField(input?.zip, strict),
    contactPhone: phoneField(input?.contactPhone, "approval phone number", false, strict),
    truckMake: text(input?.truckMake, 80),
    truckModel: text(input?.truckModel, 80),
    truckSerial: text(input?.truckSerial, 80),
    truckSubId: text(input?.truckSubId, 80),
    truckMast: text(input?.truckMast, 80),
    truckEngineMake: text(input?.truckEngineMake, 80),
    truckEngineSize: text(input?.truckEngineSize, 80),
  };
}

function readNewPartsOrder(input: NewPartsOrderInput): NewPartsOrderInput {
  const companyName = text(input?.companyName, 120);
  const email = emailField(input?.email, false);
  const phone = phoneField(input?.phone, "company phone number", false, true);
  const contactPhone = phoneField(input?.contactPhone, "approval phone number", false, true);
  if (!companyName) throw new Error("Enter the company name.");
  if (!Array.isArray(input?.lines) || input.lines.length === 0 || input.lines.length > 40) {
    throw new Error("Add a part.");
  }
  const seen = new Set<string>();
  const lines = input.lines.map((line) => {
    const description = text(line?.description, 200);
    const partNumber = text(line?.partNumber, 80);
    const qty = qtyField(line?.qty);
    const price = moneyField(line?.price);
    const markup = markupField(line?.markup);
    const cost = line?.cost == null ? price : moneyField(line.cost);
    const rawId = text(line?.id, 80);
    const id = rawId ? recordId(rawId, "Part") : crypto.randomUUID();
    if (seen.has(id)) throw new Error("Add a part.");
    seen.add(id);
    if (!description) throw new Error("Enter a part description.");
    if (qty <= 0) throw new Error("Enter a quantity.");
    return { id, partNumber, description, qty, price, cost, markup, supplier: text(line?.supplier, 120) };
  });
  return {
    companyName,
    phone,
    email,
    street: text(input?.street, 160),
    city: text(input?.city, 80),
    state: stateField(input?.state),
    zip: zipField(input?.zip, true),
    contactName: text(input?.contactName, 120),
    contactPhone,
    truckMake: text(input?.truckMake, 80),
    truckModel: text(input?.truckModel, 80),
    truckSerial: text(input?.truckSerial, 80),
    truckSubId: text(input?.truckSubId, 80),
    truckMast: text(input?.truckMast, 80),
    truckEngineMake: text(input?.truckEngineMake, 80),
    truckEngineSize: text(input?.truckEngineSize, 80),
    lines,
    paymentType: paymentTypeOf(input?.paymentType),
    paymentDetail: paymentDetailOf(input?.paymentDetail),
    status: partsStatusOf(input?.status),
  };
}

export const getBoard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ShopBoard> => {
    const shopId = await shopIdFor(context.userId);
    if (!shopId) return emptyBoard();
    return loadBoard(shopId, context.userId);
  });

export const loginGate = createServerFn({ method: "POST" }).handler(async (): Promise<{ needsOwner: boolean; shopTaken: boolean }> => {
  await ensureSchema();
  const sql = await getSql();
  const users = await sql<{ n: unknown }>`select count(*)::int as n from "user"`;
  const shops = await sql<{ n: unknown }>`select count(*)::int as n from shops`;
  return { needsOwner: num(users[0]?.n) === 0, shopTaken: num(shops[0]?.n) > 0 };
});

export const claimOwner = createServerFn({ method: "POST" })
  .validator((input: { name: string; email: string; password: string }) => ({
    name: text(input?.name, 80),
    email: text(input?.email, 160).toLowerCase(),
    password: typeof input?.password === "string" ? input.password : "",
  }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await ensureSchema();
    await claimFirstOwner(data);
    return { ok: true };
  });

export const createShop = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((name: string) => text(name, 80))
  .handler(async ({ context, data: name }): Promise<ShopBoard> => {
    if (!name) throw new Error("Enter a shop name.");
    if (await shopIdFor(context.userId)) throw new Error("This account is already in a shop.");
    await ensureSchema();
    const id = crypto.randomUUID();
    const code = inviteCode();
    await withTransaction(async (sql) => {
      await sql`lock table shops in exclusive mode`;
      const existing = await sql<{ n: unknown }>`select count(*)::int as n from shops`;
      if (num(existing[0]?.n) > 0) throw new Error("This database already has its shop. Another company needs its own database.");
      await sql`insert into shops (id, name, invite_code, doc_prefix, samples_version) values (${id}, ${name}, ${code}, ${namePrefix(name)}, 6)`;
      await sql`insert into shop_members (shop_id, user_id, role) values (${id}, ${context.userId}, 'owner')`;
    });
    return loadBoard(id, context.userId);
  });

export const joinShop = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => {
    const next = text(code, 12).toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(next)) throw new Error("Enter the shop code.");
    return next;
  })
  .handler(async (): Promise<ShopBoard> => {
    throw new Error("The owner adds people. A shop code cannot be used to join.");
  });

export const createJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: NewJobInput): NewJobInput => {
    const customerName = text(input?.customerName, 120);
    const company = text(input?.company, 120);
    const phone = phoneField(input?.phone, "company phone number", true);
    const email = emailField(input?.email, true);
    const description = text(input?.description, 2000);
    const contactPhone = phoneField(input?.contactPhone, "approval phone number", false);
    if (!customerName) throw new Error("Enter the approval personnel name.");
    if (!description) throw new Error("Enter what they called about.");
    const orderType = orderTypeOf(input?.orderType);
    return {
      customerName,
      company,
      phone,
      email,
      description,
      status: input?.status === "pending" ? "pending" : "new",
      orderType,
      pmPlan: null,
      assignedUserId: text(input?.assignedUserId, 80),
      ...jobDetails({ ...input, contactPhone }, true),
    };
  })
  .handler(async ({ context, data }): Promise<Job> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const assigned = await assignedPerson(shopId, data.assignedUserId);
    const id = crypto.randomUUID();
    const rows = await sql<{ number: unknown }>`
      with bumped as (
        update shops set next_number = next_number + 1 where id = ${shopId} returning next_number
      )
      insert into jobs (
        id, shop_id, number, customer_name, company, phone, email, description, status, tax_percent,
        street, city, state, zip, contact_phone, truck_make, truck_model, truck_serial, truck_sub_id,
        truck_mast, truck_engine_make, truck_engine_size, work_order_type, pm_plan, pm_price, assigned_user_id, assigned_name
      )
      select ${id}, ${shopId}, bumped.next_number - 1, ${data.customerName}, ${data.company}, ${data.phone},
             ${data.email}, ${data.description}, ${data.status}, s.tax_percent,
             ${data.street}, ${data.city ?? ""}, ${data.state}, ${data.zip}, ${data.contactPhone}, ${data.truckMake},
             ${data.truckModel}, ${data.truckSerial}, ${data.truckSubId}, ${data.truckMast},
             ${data.truckEngineMake}, ${data.truckEngineSize}, ${data.orderType}, ${data.pmPlan},
             ${data.orderType === "pm" ? pmPrice(data.pmPlan) : 0},
             ${assigned.userId}, ${assigned.name}
      from bumped join shops s on s.id = ${shopId}
      returning number
    `;
    if (!rows[0]) throw new Error("Could not create the job.");
    await rememberCompany(shopId, {
      name: data.company,
      phone: data.phone,
      email: data.email,
      street: data.street,
      city: data.city ?? "",
      state: data.state,
      zip: data.zip,
      contactName: data.customerName,
      contactPhone: data.contactPhone,
    });
    const board = await loadBoard(shopId, context.userId);
    const job = board.jobs.find((item) => item.id === id);
    if (!job) throw new Error("Could not create the job.");
    return job;
  });

export const createCompany = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: NewCompanyInput): NewCompanyInput => {
    const name = text(input?.name, 120);
    const email = emailField(input?.email, false);
    const phone = phoneField(input?.phone, "company phone number", false, true);
    const contactPhone = phoneField(input?.contactPhone, "approval phone number", false, true);
    if (!name) throw new Error("Enter the company name.");
    return {
      name,
      phone,
      email,
      street: text(input?.street, 160),
      city: text(input?.city, 80),
      state: stateField(input?.state),
      zip: zipField(input?.zip, true),
      contactName: text(input?.contactName, 120),
      contactPhone,
    };
  })
  .handler(async ({ context, data }): Promise<Company> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const existing = await sql<{ id: string }>`
      select id from companies where shop_id = ${shopId} and lower(name) = lower(${data.name}) limit 1
    `;
    if (existing[0]) throw new Error("That company is already saved.");
    const id = crypto.randomUUID();
    const rows = await sql<{ created_at: unknown }>`
      insert into companies (id, shop_id, name, phone, email, street, city, state, zip, contact_name, contact_phone)
      values (
        ${id}, ${shopId}, ${data.name}, ${data.phone}, ${data.email}, ${data.street}, ${data.city ?? ""}, ${data.state},
        ${data.zip}, ${data.contactName}, ${data.contactPhone}
      )
      returning created_at
    `;
    return { id, ...data, createdAt: iso(rows[0]?.created_at) ?? new Date().toISOString() };
  });

export const createPartsOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: NewPartsOrderInput) => readNewPartsOrder(input))
  .handler(async ({ context, data }): Promise<PartsOrder> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const code = await actorCode(shopId, context.userId);
    const id = crypto.randomUUID();
    const box: { row?: { number: number; createdAt: unknown } } = {};
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await withTransaction(async (sql) => {
          box.row = await insertPartsOrder(sql, shopId, id, data, code);
        });
        break;
      } catch (error) {
        box.row = undefined;
        if (!duplicateOrderNumber(error) || attempt === 2) throw error;
      }
    }
    const created = box.row;
    if (!created) throw new Error("Could not finalize the parts order.");
    await rememberCompany(shopId, {
      name: data.companyName,
      phone: data.phone,
      email: data.email,
      street: data.street,
      city: data.city ?? "",
      state: data.state,
      zip: data.zip,
      contactName: data.contactName,
      contactPhone: data.contactPhone,
    });
    await writeDocLog(shopId, context.userId, "parts", id, "Created");
    return { id, number: created.number, ...data, creatorInitials: code, createdAt: iso(created.createdAt) ?? new Date().toISOString(), qbSentAt: null, qbSentHash: null, paidAt: null, log: (await logsFor(shopId, "parts")).get(id) ?? [] };
  });

export const savePartsOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PartsOrder): PartsOrder => ({
    id: recordId(input?.id, "Parts order"),
    number: Math.max(1, Math.round(num(input?.number))),
    ...readNewPartsOrder(input),
    createdAt: iso(input?.createdAt) ?? new Date().toISOString(),
    qbSentAt: iso(input?.qbSentAt),
    qbSentHash: input?.qbSentHash ? String(input.qbSentHash).slice(0, 32) : null,
    paidAt: iso(input?.paidAt),
  }))
  .handler(async ({ context, data }): Promise<PartsOrder> => {
    const shopId = await requireShop(context.userId);
    if (!data.id) throw new Error("That parts order is missing.");
    await ensureSchema();
    const first = data.lines[0];
    await withTransaction(async (sql) => {
      const updated = await sql<{ id: string }>`
        update parts_orders set
          company_name = ${data.companyName}, phone = ${data.phone}, email = ${data.email},
          street = ${data.street}, city = ${data.city ?? ""}, state = ${data.state}, zip = ${data.zip},
          contact_name = ${data.contactName}, contact_phone = ${data.contactPhone},
          truck_make = ${data.truckMake}, truck_model = ${data.truckModel}, truck_serial = ${data.truckSerial},
          truck_sub_id = ${data.truckSubId}, truck_mast = ${data.truckMast},
          truck_engine_make = ${data.truckEngineMake}, truck_engine_size = ${data.truckEngineSize},
          part_description = ${first.description}, part_number = ${first.partNumber}, part_price = ${first.price},
          payment_type = ${data.paymentType}, payment_detail = ${data.paymentDetail}, order_status = ${data.status}
        where id = ${data.id} and shop_id = ${shopId}
        returning id
      `;
      if (!updated[0]) throw new Error("That parts order is not in this shop.");
      await sql`delete from parts_order_lines where parts_order_id = ${data.id}`;
      for (let index = 0; index < data.lines.length; index += 1) {
        const line = data.lines[index];
        await sql`
          insert into parts_order_lines (id, parts_order_id, position, part_number, description, qty, price, cost, markup, supplier)
          values (${line.id}, ${data.id}, ${index}, ${line.partNumber}, ${line.description}, ${line.qty}, ${line.price}, ${line.cost}, ${line.markup}, ${line.supplier})
        `;
      }
    });
    await writeDocLog(shopId, context.userId, "parts", data.id, "Updated");
    return { ...data, log: (await logsFor(shopId, "parts")).get(data.id) ?? [] };
  });

export const saveJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    id: string;
    customerName: string;
    company: string;
    phone: string;
    email: string;
    description: string;
    workNotes: string;
    taxPercent: number;
    street: string;
    city?: string;
    state: string;
    zip: string;
    contactPhone: string;
    truckMake: string;
    truckModel: string;
    truckSerial: string;
    truckSubId: string;
    truckMast: string;
    truckEngineMake: string;
    truckEngineSize: string;
    orderType: OrderType;
    pmPlan: PmPlan | null;
    pmChecks: PmChecks;
  }) => {
    const email = emailField(input?.email, false);
    const phone = phoneField(input?.phone, "company phone number", false);
    const contactPhone = phoneField(input?.contactPhone, "approval phone number", false);
    const orderType = orderTypeOf(input?.orderType);
    const pmPlan = orderType === "pm" ? pmPlanOf(input?.pmPlan) : null;
    return {
      id: recordId(input?.id, "Work order"),
      customerName: text(input?.customerName, 120),
      company: text(input?.company, 120),
      phone,
      email,
      description: text(input?.description, 2000),
      workNotes: text(input?.workNotes, 4000),
      taxPercent: taxField(input?.taxPercent),
      ...jobDetails({ ...input, contactPhone }),
      orderType,
      pmPlan,
      pmChecks: pmChecksOf(input?.pmChecks),
    };
  })
  .handler(async ({ context, data }) => {
    const member = await membershipFor(context.userId);
    if (!member) throw new Error("Join a shop first.");
    await ensureSchema();
    const sql = await getSql();
    const current = await sql<{ status: string; pm_plan: string | null; pm_price: unknown }>`
      select status, pm_plan, pm_price from jobs where id = ${data.id} and shop_id = ${member.shopId}
    `;
    if (!current[0]) throw new Error("That work order is not on this shop.");
    if (current[0].status === "completed" || current[0].status === "void") throw new Error("This work order is closed.");
    const samePlan = (current[0].pm_plan ?? null) === data.pmPlan && data.orderType === "pm";
    const stored = num(current[0].pm_price);
    const pmAmount = data.orderType === "pm" && data.pmPlan ? (samePlan && stored > 0 ? stored : pmPrice(data.pmPlan)) : 0;
    const keepTax = member.role === "tech";
    await sql`
      update jobs set
        customer_name = ${data.customerName}, company = ${data.company}, phone = ${data.phone}, email = ${data.email},
        description = ${data.description}, tax_percent = case when ${keepTax} then tax_percent else ${data.taxPercent} end,
        street = ${data.street}, city = ${data.city ?? ""}, state = ${data.state}, zip = ${data.zip}, contact_phone = ${data.contactPhone},
        truck_make = ${data.truckMake}, truck_model = ${data.truckModel}, truck_serial = ${data.truckSerial},
        truck_sub_id = ${data.truckSubId}, truck_mast = ${data.truckMast},
        truck_engine_make = ${data.truckEngineMake}, truck_engine_size = ${data.truckEngineSize},
        work_order_type = ${data.orderType}, pm_plan = ${data.pmPlan}, pm_price = ${pmAmount}, pm_checks = ${JSON.stringify(data.pmChecks)}
      where id = ${data.id} and shop_id = ${member.shopId} and status in ('new', 'pending')
    `;
  });

export const saveWorkNotes = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; workNotes: string; base: string; force?: boolean }) => ({
    id: recordId(input?.id, "Work order"),
    workNotes: text(input?.workNotes, 4000),
    base: text(input?.base, 4000),
    force: input?.force === true,
  }))
  .handler(async ({ context, data }): Promise<{ ok: true } | { ok: false; conflict: string }> => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update jobs set work_notes = ${data.workNotes}
      where id = ${data.id} and shop_id = ${shopId} and status in ('new', 'pending')
        and (${data.force} or work_notes = ${data.base} or work_notes = ${data.workNotes})
      returning id
    `;
    if (updated[0]) return { ok: true };
    const rows = await sql<{ status: string }>`
      select status from jobs where id = ${data.id} and shop_id = ${shopId}
    `;
    if (!rows[0]) return { ok: false, conflict: "That work order is no longer on the shop." };
    if (rows[0].status === "completed") return { ok: false, conflict: "This work order was closed before the notes synced." };
    return { ok: false, conflict: "Notes were changed on another phone. Your notes are still on this phone." };
  });

export const setIntakeStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: "new" | "pending" }) => ({
    id: recordId(input?.id, "Work order"),
    status: input?.status === "pending" ? "pending" as const : "new" as const,
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    await sql`
      update jobs set status = ${data.status}
      where id = ${data.id} and shop_id = ${shopId} and started_at is null and status in ('new', 'pending')
    `;
  });

export const startJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; lineId: string }) => ({
    id: recordId(input?.id, "Work order"),
    lineId: recordId(input?.lineId, "Labor line"),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const shops = await sql<{ tax_percent: unknown; labor_rate: unknown }>`
      select tax_percent, labor_rate from shops where id = ${shopId}
    `;
    await sql`
      update jobs set status = 'pending', started_at = now(), tax_percent = ${num(shops[0]?.tax_percent)}
      where id = ${data.id} and shop_id = ${shopId} and started_at is null and status in ('new', 'pending')
    `;
    const opened = await sql<{ shop_id: string; status: string }>`
      select shop_id, status from jobs where id = ${data.id}
    `;
    const job = opened[0];
    if (!canAttachLine(job ? { shopId: String(job.shop_id), status: String(job.status) } : null, shopId)) return;
    const code = await actorCode(shopId, context.userId);
    const kind = await sql<{ work_order_type: string }>`select work_order_type from jobs where id = ${data.id} and shop_id = ${shopId}`;
    if (kind[0]?.work_order_type !== "pm") {
      await sql`
        insert into labor_lines (id, job_id, position, description, hours, rate, added_by, added_at)
        select ${data.lineId || crypto.randomUUID()}, j.id, 0, '', 1, ${clampNumber(shops[0]?.labor_rate, MAX_RATE) || 135}, ${code}, now()
        from jobs j
        where j.id = ${data.id} and j.shop_id = ${shopId} and j.status in ('new', 'pending')
        on conflict (id) do nothing
      `;
    }
  });

export const addLabor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; lineId: string }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    lineId: recordId(input?.lineId, "Line"),
  }))
  .handler(async ({ context, data }): Promise<WriteResult> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const shops = await sql<{ labor_rate: unknown }>`select labor_rate from shops where id = ${shopId}`;
    const counts = await sql<{ n: unknown }>`select count(*)::int as n from labor_lines where job_id = ${data.jobId}`;
    const code = await actorCode(shopId, context.userId);
    const inserted = await sql<{ id: string }>`
      insert into labor_lines (id, job_id, position, description, hours, rate, added_by, added_at)
      select ${data.lineId || crypto.randomUUID()}, j.id, ${num(counts[0]?.n)}, '', 1, ${clampNumber(shops[0]?.labor_rate, MAX_RATE) || 135}, ${code}, now()
      from jobs j
      where j.id = ${data.jobId} and j.shop_id = ${shopId} and j.started_at is not null and j.status in ('new', 'pending')
      on conflict (id) do nothing
      returning id
    `;
    if (inserted[0]) return { ok: true };
    const existing = await sql<{ id: string }>`
      select l.id from labor_lines l
      join jobs j on j.id = l.job_id
      where l.id = ${data.lineId} and l.job_id = ${data.jobId} and j.shop_id = ${shopId}
    `;
    if (existing[0]) return { ok: true };
    return { ok: false, conflict: unchangedWriteConflict(await openJob(sql, shopId, data.jobId), "line") };
  });

export const addPart = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; lineId: string }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    lineId: recordId(input?.lineId, "Line"),
  }))
  .handler(async ({ context, data }): Promise<WriteResult> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const counts = await sql<{ n: unknown }>`select count(*)::int as n from part_lines where job_id = ${data.jobId}`;
    const code = await actorCode(shopId, context.userId);
    const inserted = await sql<{ id: string }>`
      insert into part_lines (id, job_id, position, part_number, description, qty, price, added_by, taxable)
      select ${data.lineId || crypto.randomUUID()}, j.id, ${num(counts[0]?.n)}, '', '', 1, 0, ${code}, true
      from jobs j
      where j.id = ${data.jobId} and j.shop_id = ${shopId} and j.started_at is not null and j.status in ('new', 'pending')
      on conflict (id) do nothing
      returning id
    `;
    if (inserted[0]) return { ok: true };
    const existing = await sql<{ id: string }>`
      select p.id from part_lines p
      join jobs j on j.id = p.job_id
      where p.id = ${data.lineId} and p.job_id = ${data.jobId} and j.shop_id = ${shopId}
    `;
    if (existing[0]) return { ok: true };
    return { ok: false, conflict: unchangedWriteConflict(await openJob(sql, shopId, data.jobId), "line") };
  });

export const saveLabor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; line: LaborLine }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    line: {
      id: recordId(input?.line?.id, "Labor line"),
      description: text(input?.line?.description, MAX_NOTE),
      hours: hoursField(input?.line?.hours),
      rate: rateField(input?.line?.rate),
      warranty: input?.line?.warranty === true,
      afterHours: input?.line?.afterHours === true,
      status: (["return", "parts", "approval", "completed"].includes(String(input?.line?.status)) ? String(input.line.status) : "") as LaborLine["status"],
    },
  }))
  .handler(async ({ context, data }): Promise<WriteResult> => {
    const member = await membershipFor(context.userId);
    if (!member) throw new Error("Join a shop first.");
    await ensureSchema();
    const sql = await getSql();
    const code = await actorCode(member.shopId, context.userId);
    const isTech = member.role === "tech";
    const updated = await sql<{ id: string }>`
      update labor_lines l set
        description = ${data.line.description}, hours = ${data.line.hours},
        rate = case
          when ${isTech} and l.after_hours = ${data.line.afterHours} then l.rate
          else ${data.line.rate}
        end,
        warranty = ${data.line.warranty},
        after_hours = ${data.line.afterHours},
        status = ${data.line.status ?? ""},
        added_by = case
          when l.description = '' and ${data.line.description} <> '' then ${code}
          else l.added_by
        end
      from jobs j
      where l.id = ${data.line.id} and l.job_id = ${data.jobId}
        and j.id = l.job_id and j.shop_id = ${member.shopId} and j.status in ('new', 'pending')
      returning l.id
    `;
    if (updated[0]) return { ok: true };
    return { ok: false, conflict: unchangedWriteConflict(await openJob(sql, member.shopId, data.jobId), "labor") };
  });

export const savePart = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; line: PartLine }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    line: {
      id: recordId(input?.line?.id, "Part line"),
      partNumber: text(input?.line?.partNumber, 80),
      description: text(input?.line?.description, 200),
      qty: clampNumber(input?.line?.qty, MAX_QTY),
      price: clampNumber(input?.line?.price, MAX_MONEY),
      noCharge: input?.line?.noCharge === true,
      taxable: input?.line?.taxable !== false,
    },
  }))
  .handler(async ({ context, data }): Promise<WriteResult> => {
    const member = await membershipFor(context.userId);
    if (!member) throw new Error("Join a shop first.");
    await ensureSchema();
    const sql = await getSql();
    const code = await actorCode(member.shopId, context.userId);
    const keepPrice = member.role === "tech";
    const updated = await sql<{ id: string }>`
      update part_lines p set
        part_number = ${data.line.partNumber}, description = ${data.line.description},
        qty = ${data.line.qty},
        price = case when ${keepPrice} then p.price else ${data.line.price} end,
        no_charge = case when ${keepPrice} then p.no_charge else ${data.line.noCharge} end,
        taxable = ${data.line.taxable},
        added_by = case
          when p.part_number = '' and p.description = '' and (${data.line.partNumber} <> '' or ${data.line.description} <> '') then ${code}
          else p.added_by
        end
      from jobs j
      where p.id = ${data.line.id} and p.job_id = ${data.jobId}
        and j.id = p.job_id and j.shop_id = ${member.shopId} and j.status in ('new', 'pending')
      returning p.id
    `;
    if (updated[0]) return { ok: true };
    return { ok: false, conflict: unchangedWriteConflict(await openJob(sql, member.shopId, data.jobId), "part") };
  });

export const removeLabor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; lineId: string }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    lineId: recordId(input?.lineId, "Line"),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    await sql`
      delete from labor_lines l using jobs j
      where l.id = ${data.lineId} and l.job_id = ${data.jobId} and j.id = l.job_id and j.shop_id = ${shopId}
        and j.status in ('new', 'pending')
    `;
  });

export const removePart = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; lineId: string }) => ({
    jobId: recordId(input?.jobId, "Work order"),
    lineId: recordId(input?.lineId, "Line"),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    await sql`
      delete from part_lines p using jobs j
      where p.id = ${data.lineId} and p.job_id = ${data.jobId} and j.id = p.job_id and j.shop_id = ${shopId}
        and j.status in ('new', 'pending')
    `;
  });

export const markQuickBooksSent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobs?: { id: string; hash: string }[]; partsOrders?: { id: string; hash: string }[] }) => ({
    jobs: (input?.jobs ?? []).slice(0, 500).map((row) => ({
      id: recordId(row?.id, "Work order"),
      hash: String(row?.hash ?? "").trim().slice(0, 32),
    })),
    partsOrders: (input?.partsOrders ?? []).slice(0, 500).map((row) => ({
      id: recordId(row?.id, "Parts order"),
      hash: String(row?.hash ?? "").trim().slice(0, 32),
    })),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    for (const row of data.jobs) {
      if (!row.hash) continue;
      await sql`
        update jobs set qb_sent_at = now(), qb_sent_hash = ${row.hash}
        where shop_id = ${shopId} and id = ${row.id}
      `;
    }
    for (const row of data.partsOrders) {
      if (!row.hash) continue;
      await sql`
        update parts_orders set qb_sent_at = now(), qb_sent_hash = ${row.hash}
        where shop_id = ${shopId} and id = ${row.id}
      `;
    }
  });

export const completeJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; signature: string; signerName: string }) => {
    const signature = signatureField(input?.signature);
    const signerName = signerNameField(input?.signerName);
    return { id: recordId(input?.id, "Work order"), signature, signerName };
  })
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const existing = await sql<{ status: string; signer_name: string; started_at: string | null }>`
      select status, signer_name, started_at from jobs where id = ${data.id} and shop_id = ${shopId}
    `;
    if (!existing[0]?.started_at) throw new Error("Start the work order before the signature can sync.");
    const signedBy = String(existing[0].signer_name ?? "").trim();
    if (signedBy && signedBy !== data.signerName.trim()) throw new Error("Already signed by someone else.");
    if (existing[0].status === "completed") return;
    const waiting = await sql<{ n: number }>`
      select count(*)::int as n from part_lines
      where job_id = ${data.id} and price <= 0 and not no_charge
        and (btrim(coalesce(description, '')) <> '' or btrim(coalesce(part_number, '')) <> '')
    `;
    const needsPrice = Number(waiting[0]?.n ?? 0) > 0;
    if (needsPrice) {
      await sql`
        update jobs set status = 'pending', completed_at = null, signature = ${data.signature}, signer_name = ${data.signerName}, signed_at = coalesce(signed_at, now())
        where id = ${data.id} and shop_id = ${shopId} and status in ('new', 'pending')
      `;
      return;
    }
    await sql`
      update jobs set status = 'completed', signature = ${data.signature}, signer_name = ${data.signerName},
        signed_at = coalesce(signed_at, now()), completed_at = coalesce(completed_at, now()),
        tax_percent = (select tax_percent from shops where id = ${shopId})
      where id = ${data.id} and shop_id = ${shopId} and status in ('new', 'pending')
    `;
  });

export const closeJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => recordId(id, "Work order"))
  .handler(async ({ context, data: id }) => {
    const shopId = await requireEditor(context.userId);
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update jobs set status = 'completed', completed_at = coalesce(completed_at, now()),
        tax_percent = (select tax_percent from shops where id = ${shopId})
      where id = ${id} and shop_id = ${shopId} and started_at is not null and status in ('new', 'pending')
        and signature is not null and btrim(signer_name) <> ''
        and not exists (
          select 1 from part_lines
          where job_id = jobs.id and price <= 0 and not no_charge
            and (btrim(coalesce(description, '')) <> '' or btrim(coalesce(part_number, '')) <> '')
        )
      returning id
    `;
    if (!updated[0]) throw new Error("Price the parts and keep the signature before closing.");
  });

export const assignJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; userId: string }) => ({
    id: recordId(input?.id, "Work order"),
    userId: text(input?.userId, 80),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireEditor(context.userId);
    const assigned = await assignedPerson(shopId, data.userId);
    if (!assigned.userId) throw new Error("Choose a person on this shop.");
    const code = await actorCode(shopId, context.userId);
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update jobs set assigned_user_id = ${assigned.userId}, assigned_name = ${assigned.name}, linked_by = ${code}
      where id = ${data.id} and shop_id = ${shopId} and status in ('new', 'pending')
      returning id
    `;
    if (!updated[0]) throw new Error("A closed invoice cannot be linked.");
  });

export const reopenJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => recordId(id, "Work order"))
  .handler(async ({ context, data: id }) => {
    const shopId = await requireEditor(context.userId);
    const sql = await getSql();
    await sql`
      update jobs set status = 'pending', completed_at = null
      where id = ${id} and shop_id = ${shopId} and status = 'completed'
    `;
  });

export const voidJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => recordId(id, "Work order"))
  .handler(async ({ context, data: id }) => {
    const shopId = await requireEditor(context.userId);
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update jobs set status = 'void'
      where id = ${id} and shop_id = ${shopId} and status = 'completed'
      returning id
    `;
    if (!updated[0]) throw new Error("Only a closed invoice can be voided.");
  });

export const deleteJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => recordId(id, "Work order"))
  .handler(async ({ context, data: id }) => {
    const shopId = await requireEditor(context.userId);
    const sql = await getSql();
    const removed = await sql<{ id: string }>`
      delete from jobs where id = ${id} and shop_id = ${shopId} and status in ('new', 'pending')
      returning id
    `;
    if (!removed[0]) throw new Error("A closed invoice stays on the record. Void it instead.");
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { shopName: string; shopPhone: string; shopEmail: string; laborRate: number; taxPercent: number; docPrefix: string }) => {
    const shopEmail = emailField(input?.shopEmail, false);
    const shopPhone = phoneField(input?.shopPhone, "shop phone", false);
    return {
      shopName: text(input?.shopName, 80),
      shopPhone,
      shopEmail,
      laborRate: rateField(input?.laborRate),
      taxPercent: taxField(input?.taxPercent),
      docPrefix: namePrefix(input?.docPrefix || input?.shopName || ""),
    };
  })
  .handler(async ({ context, data }) => {
    const shopId = await requireEditor(context.userId);
    const sql = await getSql();
    await sql`
      update shops set name = ${data.shopName}, phone = ${data.shopPhone}, email = ${data.shopEmail},
        labor_rate = ${data.laborRate}, tax_percent = ${data.taxPercent}, doc_prefix = ${data.docPrefix}
      where id = ${shopId}
    `;
    await sql`
      update jobs set tax_percent = ${data.taxPercent}
      where shop_id = ${shopId} and status in ('new', 'pending')
    `;
  });

export const createPurchaseOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: NewPoInput) => {
    const description = text(input?.description, 2000);
    const price = moneyField(input?.price);
    const markup = markupField(input?.markup);
    const cost = input?.cost == null ? price : moneyField(input.cost);
    const jobId = optionalId(input?.jobId);
    if (!description) throw new Error("Enter a description.");
    return { description, price, cost, markup, jobId: jobId || null };
  })
  .handler(async ({ context, data }): Promise<PurchaseOrder> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    if (data.jobId) {
      const jobs = await sql<{ id: string }>`select id from jobs where id = ${data.jobId} and shop_id = ${shopId}`;
      if (!jobs[0]) throw new Error("That work order is not in this shop.");
    }
    const id = crypto.randomUUID();
    const rows = await sql<{ number: unknown; created_at: unknown }>`
      with bumped as (
        update shops set next_po = next_po + 1 where id = ${shopId} returning next_po
      )
      insert into purchase_orders (id, shop_id, number, description, price, cost, markup, status, job_id)
      select ${id}, ${shopId}, bumped.next_po - 1, ${data.description}, ${data.price}, ${data.cost}, ${data.markup}, 'open', ${data.jobId}
      from bumped
      returning number, created_at
    `;
    const row = rows[0];
    if (!row) throw new Error("Could not create the purchase order.");
    await writeDocLog(shopId, context.userId, "po", id, "Created");
    return {
      id,
      number: num(row.number),
      creatorInitials: "",
      description: data.description,
      price: data.price,
      cost: data.cost,
      markup: data.markup,
      status: "open",
      jobId: data.jobId,
      createdAt: iso(row.created_at) ?? new Date().toISOString(),
      log: (await logsFor(shopId, "po")).get(id) ?? [],
    };
  });

export const saveOfflineJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: Job) => input)
  .handler(async ({ context, data }): Promise<{ id: string; number: number }> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const initials = namePrefix(data.creatorInitials).slice(0, 4);
    if (!initials) throw new Error("That work order needs initials.");
    const assigned = await assignedPerson(shopId, data.assignedUserId);
    const id = recordId(data.id, "Work order");
    const requested = Math.max(1, Math.round(num(data.number)));
    let number = requested;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        const inserted = await sql<{ number: unknown }>`
          insert into jobs (
            id, shop_id, number, creator_initials, customer_name, company, phone, email, description, status, tax_percent,
            street, city, state, zip, contact_phone, truck_make, truck_model, truck_serial, truck_sub_id,
            truck_mast, truck_engine_make, truck_engine_size, work_order_type, pm_plan, pm_price, created_at,
            assigned_user_id, assigned_name
          )
          select ${id}, ${shopId}, ${number}, ${initials}, ${text(data.customerName, 120)}, ${text(data.company, 120)},
                 ${text(data.phone, 40)}, ${text(data.email, 160)}, ${text(data.description, 2000)}, ${data.status === "pending" ? "pending" : "new"},
                 s.tax_percent, ${text(data.street, 160)}, ${text(data.city, 80)}, ${text(data.state, 40)}, ${text(data.zip, 12)}, ${text(data.contactPhone, 20)},
                 ${text(data.truckMake, 80)}, ${text(data.truckModel, 80)}, ${text(data.truckSerial, 80)}, ${text(data.truckSubId, 80)},
                 ${text(data.truckMast, 80)}, ${text(data.truckEngineMake, 80)}, ${text(data.truckEngineSize, 80)},
                 ${orderTypeOf(data.orderType)}, ${null}, ${0}, ${iso(data.createdAt) ?? new Date().toISOString()},
                 ${assigned.userId}, ${assigned.name}
          from shops s where s.id = ${shopId}
          on conflict (id) do nothing
          returning number
        `;
        if (!inserted[0]) {
          const existing = await sql<{ number: unknown }>`select number from jobs where id = ${id} and shop_id = ${shopId}`;
          if (!existing[0]) throw new Error("Could not save the work order.");
          return { id, number: num(existing[0].number) };
        }
        await rememberCompany(shopId, {
          name: text(data.company, 120),
          phone: text(data.phone, 40),
          email: text(data.email, 160),
          street: text(data.street, 160),
          city: text(data.city, 80),
          state: text(data.state, 40),
          zip: text(data.zip, 12),
          contactName: text(data.customerName, 120),
          contactPhone: text(data.contactPhone, 20),
        });
        await noteNumberChange(shopId, context.userId, "job", id, initials, requested, number);
        return { id, number };
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "";
        if (!messageText.toLowerCase().includes("unique") && !messageText.toLowerCase().includes("duplicate")) throw error;
        number += 1;
      }
    }
    throw new Error("Could not save the work order.");
  });

export const saveOfflinePurchaseOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PurchaseOrder) => input)
  .handler(async ({ context, data }): Promise<{ id: string; number: number; log: DocLog[] }> => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    const initials = namePrefix(data.creatorInitials).slice(0, 4);
    if (!initials) throw new Error("That purchase order needs initials.");
    const id = recordId(data.id, "Purchase order");
    const jobId = data.jobId ? recordId(data.jobId, "Work order") : null;
    if (jobId) {
      const jobs = await sql<{ id: string }>`select id from jobs where id = ${jobId} and shop_id = ${shopId}`;
      if (!jobs[0]) throw new Error("The work order for this purchase order is not on the shop.");
    }
    const requested = Math.max(1, Math.round(num(data.number)));
    let number = requested;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        const inserted = await sql<{ number: unknown }>`
          insert into purchase_orders (id, shop_id, number, creator_initials, description, price, cost, markup, status, job_id, created_at)
          values (
            ${id}, ${shopId}, ${number}, ${initials}, ${text(data.description, 2000)}, ${clampNumber(data.price, MAX_MONEY)},
            ${clampNumber(data.cost, MAX_MONEY)}, ${clampNumber(data.markup, 1000)},
            'open', ${jobId}, ${iso(data.createdAt) ?? new Date().toISOString()}
          )
          on conflict (id) do nothing
          returning number
        `;
        if (!inserted[0]) {
          const existing = await sql<{ number: unknown }>`select number from purchase_orders where id = ${id} and shop_id = ${shopId}`;
          if (!existing[0]) throw new Error("Could not save the purchase order.");
          return { id, number: num(existing[0].number), log: (await logsFor(shopId, "po")).get(id) ?? [] };
        }
        await writeDocLog(shopId, context.userId, "po", id, "Created");
        await noteNumberChange(shopId, context.userId, "po", id, initials, requested, number);
        return { id, number, log: (await logsFor(shopId, "po")).get(id) ?? [] };
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "";
        if (!messageText.toLowerCase().includes("unique") && !messageText.toLowerCase().includes("duplicate")) throw error;
        number += 1;
      }
    }
    throw new Error("Could not save the purchase order.");
  });

export const savePurchaseOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PurchaseOrder) => {
    const description = text(input?.description, 2000);
    const price = moneyField(input?.price);
    const markup = markupField(input?.markup);
    const cost = input?.cost == null ? price : moneyField(input.cost);
    const jobId = optionalId(input?.jobId);
    if (!description) throw new Error("Enter a description.");
    return {
      id: recordId(input?.id, "Purchase order"),
      description,
      price,
      cost,
      markup,
      status: input?.status === "closed" ? "closed" as const : "open" as const,
      jobId: jobId || null,
    };
  })
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    await ensureSchema();
    const sql = await getSql();
    if (data.jobId) {
      const jobs = await sql<{ id: string }>`select id from jobs where id = ${data.jobId} and shop_id = ${shopId}`;
      if (!jobs[0]) throw new Error("That work order is not in this shop.");
    }
    const updated = await sql<{ id: string }>`
      update purchase_orders set description = ${data.description}, price = ${data.price}, cost = ${data.cost},
        markup = ${data.markup}, status = ${data.status}, job_id = ${data.jobId}
      where id = ${data.id} and shop_id = ${shopId}
      returning id
    `;
    if (!updated[0]) throw new Error("That purchase order is not in this shop.");
    await writeDocLog(shopId, context.userId, "po", data.id, "Updated");
  });

async function backupHistory(shopId: string): Promise<{ po: Map<string, DocLog[]>; parts: Map<string, DocLog[]> }> {
  const sql = await getSql();
  const rows = await sql<Record<string, unknown>>`
    select id, doc_kind, doc_id, person, initials, action, created_at
    from doc_log
    where shop_id = ${shopId}
    order by created_at asc
  `;
  if (rows.length > 20000) throw new Error("This shop has more history than one backup can hold.");
  const po = new Map<string, DocLog[]>();
  const parts = new Map<string, DocLog[]>();
  for (const row of rows) {
    const bucket = row.doc_kind === "po" ? po : parts;
    const docId = String(row.doc_id ?? "");
    const list = bucket.get(docId) ?? [];
    list.push({
      id: String(row.id),
      person: text(row.person, 80),
      initials: lineCode(String(row.initials ?? "")),
      action: row.action === "Created" ? "Created" : "Updated",
      at: iso(row.created_at) ?? new Date().toISOString(),
    });
    bucket.set(docId, list);
  }
  return { po, parts };
}

async function backupDecisions(shopId: string): Promise<BackupDecision[]> {
  const sql = await getSql();
  const rows = await sql<Record<string, unknown>>`
    select id, user_id, person, doc_kind, doc_id, doc_label, place, summary, phone_text, shop_text,
           allow_phone, status, op_id, payload, created_at
    from shop_decisions
    where shop_id = ${shopId}
    order by created_at asc
  `;
  if (rows.length > 5000) throw new Error("This shop has more decisions than one backup can hold.");
  return rows.map((row) => ({
    ...decisionOf(row),
    payload: text(row.payload, 12_000),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
  }));
}

export const readBackup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ShopBackup> => {
    const shopId = await requireOwner(context.userId);
    const board = await loadBoard(shopId, context.userId);
    if (!board.shop) throw new Error("Name the shop before downloading a backup.");
    const history = await backupHistory(shopId);
    return buildBackup(
      {
        shopName: board.shop.shopName,
        shopPhone: board.shop.shopPhone,
        shopEmail: board.shop.shopEmail,
        laborRate: board.shop.laborRate,
        taxPercent: board.shop.taxPercent,
        nextNumber: board.shop.nextNumber,
        nextPo: board.shop.nextPo,
        docPrefix: board.shop.docPrefix,
      },
      board.jobs,
      board.purchaseOrders.map((order) => ({ ...order, log: history.po.get(order.id) ?? [] })),
      board.companies,
      board.partsOrders.map((order) => ({ ...order, log: history.parts.get(order.id) ?? [] })),
      await backupDecisions(shopId),
    );
  });

export const restoreBackup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: ShopBackup) => parseBackup(input))
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    await ensureSchema();
    await withTransaction(async (sql) => {
      await sql`delete from jobs where shop_id = ${shopId}`;
      await sql`delete from purchase_orders where shop_id = ${shopId}`;
      await sql`delete from companies where shop_id = ${shopId}`;
      await sql`delete from parts_orders where shop_id = ${shopId}`;
      await sql`delete from doc_log where shop_id = ${shopId}`;
      await sql`delete from shop_decisions where shop_id = ${shopId}`;
      await sql`
        update shops set name = ${text(data.shop.shopName, 80)}, phone = ${text(data.shop.shopPhone, 20)},
          email = ${text(data.shop.shopEmail, 160)}, labor_rate = ${clampNumber(data.shop.laborRate, MAX_RATE) || 135},
          tax_percent = ${Math.min(100, clampNumber(data.shop.taxPercent, 100))},
          next_number = ${Math.max(1, Math.round(num(data.shop.nextNumber)))},
          next_po = ${Math.max(1, Math.round(num(data.shop.nextPo)))},
          doc_prefix = ${namePrefix(data.shop.docPrefix || data.shop.shopName || "")},
          samples_version = 6
        where id = ${shopId}
      `;
      for (const job of data.jobs) {
        await sql`
          insert into jobs (
            id, shop_id, number, creator_initials, customer_name, company, phone, email, description, work_notes, status,
            created_at, started_at, completed_at, tax_percent, signature, signer_name, signed_at, qb_sent_at,
            qb_sent_hash, paid_at, street, city, state, zip, contact_phone, truck_make, truck_model, truck_serial, truck_sub_id,
            truck_mast, truck_engine_make, truck_engine_size, work_order_type, pm_plan, pm_price, pm_checks,
            assigned_user_id, assigned_name, linked_by
          ) values (
            ${job.id}, ${shopId}, ${job.number}, ${namePrefix(job.creatorInitials).slice(0, 4)}, ${text(job.customerName, 120)}, ${text(job.company, 120)},
            ${text(job.phone, 40)}, ${text(job.email, 160)}, ${text(job.description, 2000)}, ${text(job.workNotes, 4000)},
            ${job.status}, ${job.createdAt}, ${job.startedAt}, ${job.completedAt}, ${clampNumber(job.taxPercent, 100)},
            ${job.signature}, ${text(job.signerName, 120)}, ${job.signedAt}, ${job.qbSentAt}, ${job.qbSentHash}, ${job.paidAt}, ${text(job.street, 160)}, ${text(job.city, 80)}, ${text(job.state, 40)},
            ${text(job.zip, 12)}, ${text(job.contactPhone, 20)}, ${text(job.truckMake, 80)}, ${text(job.truckModel, 80)},
            ${text(job.truckSerial, 80)}, ${text(job.truckSubId, 80)}, ${text(job.truckMast, 80)},
            ${text(job.truckEngineMake, 80)}, ${text(job.truckEngineSize, 80)}, ${orderTypeOf(job.orderType)}, ${job.orderType === "pm" ? pmPlanOf(job.pmPlan) : null}, ${job.orderType === "pm" && job.pmAmount && job.pmAmount > 0 ? clampNumber(job.pmAmount, MAX_MONEY) : job.orderType === "pm" ? pmPrice(pmPlanOf(job.pmPlan)) : 0}, ${JSON.stringify(pmChecksOf(job.pmChecks))},
            ${text(job.assignedUserId, 80)}, ${text(job.assignedName, 80)}, ${lineCode(job.linkedBy)}
          )
        `;
        for (let index = 0; index < job.labor.length; index += 1) {
          const line = job.labor[index];
          await sql`
            insert into labor_lines (id, job_id, position, description, hours, rate, added_by, added_at)
            values (${line.id}, ${job.id}, ${index}, ${text(line.description, MAX_NOTE)}, ${clampNumber(line.hours, MAX_HOURS)}, ${clampNumber(line.rate, MAX_RATE)}, ${lineCode(line.addedBy)}, ${line.addedAt ?? null})
          `;
        }
        for (let index = 0; index < job.parts.length; index += 1) {
          const line = job.parts[index];
          await sql`
            insert into part_lines (id, job_id, position, part_number, description, qty, price, added_by, no_charge, taxable)
            values (${line.id}, ${job.id}, ${index}, ${text(line.partNumber, 80)}, ${text(line.description, 200)}, ${clampNumber(line.qty, MAX_QTY)}, ${clampNumber(line.price, MAX_MONEY)}, ${lineCode(line.addedBy)}, ${line.noCharge === true}, ${line.taxable !== false})
          `;
        }
      }
      for (const po of data.purchaseOrders) {
        await sql`
          insert into purchase_orders (id, shop_id, number, creator_initials, description, price, cost, markup, status, job_id, created_at)
          values (
            ${po.id}, ${shopId}, ${po.number}, ${namePrefix(po.creatorInitials).slice(0, 4)}, ${text(po.description, 2000)}, ${clampNumber(po.price, MAX_MONEY)},
            ${clampNumber(po.cost, MAX_MONEY)}, ${clampNumber(po.markup, 1000)},
            ${po.status}, ${po.jobId}, ${po.createdAt}
          )
        `;
      }
      for (const company of data.companies) {
        await sql`
          insert into companies (id, shop_id, name, phone, email, street, city, state, zip, contact_name, contact_phone, created_at)
          values (
            ${company.id}, ${shopId}, ${text(company.name, 120)}, ${text(company.phone, 40)}, ${text(company.email, 160)},
            ${text(company.street, 160)}, ${text(company.city, 80)}, ${text(company.state, 40)}, ${text(company.zip, 12)},
            ${text(company.contactName, 120)}, ${text(company.contactPhone, 40)}, ${company.createdAt}
          )
        `;
      }
      for (const order of data.partsOrders) {
        const first = order.lines[0] ?? { id: `${order.id}-line`, partNumber: "", description: "Part", qty: 1, price: 0, cost: 0, markup: 0 };
        await sql`
          insert into parts_orders (
            id, shop_id, number, company_name, phone, email, street, city, state, zip, contact_name, contact_phone,
            truck_make, truck_model, truck_serial, truck_sub_id, truck_mast, truck_engine_make, truck_engine_size,
            part_description, part_number, part_price, payment_type, payment_detail, order_status, created_at,
            qb_sent_at, qb_sent_hash, paid_at, creator_initials
          ) values (
            ${order.id}, ${shopId}, ${order.number}, ${text(order.companyName, 120)}, ${text(order.phone, 40)},
            ${text(order.email, 160)}, ${text(order.street, 160)}, ${text(order.city, 80)}, ${text(order.state, 40)}, ${text(order.zip, 12)},
            ${text(order.contactName, 120)}, ${text(order.contactPhone, 40)}, ${text(order.truckMake, 80)},
            ${text(order.truckModel, 80)}, ${text(order.truckSerial, 80)}, ${text(order.truckSubId, 80)},
            ${text(order.truckMast, 80)}, ${text(order.truckEngineMake, 80)}, ${text(order.truckEngineSize, 80)},
            ${text(first.description, 200)}, ${text(first.partNumber, 80)}, ${clampNumber(first.price, MAX_MONEY)},
            ${paymentTypeOf(order.paymentType)}, ${paymentDetailOf(order.paymentDetail)}, ${partsStatusOf(order.status)},
            ${order.createdAt}, ${order.qbSentAt}, ${order.qbSentHash}, ${order.paidAt}, ${lineCode(order.creatorInitials)}
          )
        `;
        for (let index = 0; index < order.lines.length; index += 1) {
          const line = order.lines[index];
          await sql`
            insert into parts_order_lines (id, parts_order_id, position, part_number, description, qty, price, cost, markup, supplier)
            values (${line.id}, ${order.id}, ${index}, ${text(line.partNumber, 80)}, ${text(line.description, 200)}, ${clampNumber(line.qty, MAX_QTY) || 1}, ${clampNumber(line.price, MAX_MONEY)}, ${clampNumber(line.cost, MAX_MONEY)}, ${clampNumber(line.markup, 1000)}, ${text(line.supplier, 120)})
          `;
        }
      }
      for (const order of data.purchaseOrders) {
        for (const entry of order.log ?? []) {
          await sql`
            insert into doc_log (id, shop_id, doc_kind, doc_id, user_id, person, initials, action, created_at)
            values (${entry.id}, ${shopId}, 'po', ${order.id}, '', ${text(entry.person, 80)}, ${lineCode(entry.initials)}, ${entry.action}, ${entry.at})
          `;
        }
      }
      for (const order of data.partsOrders) {
        for (const entry of order.log ?? []) {
          await sql`
            insert into doc_log (id, shop_id, doc_kind, doc_id, user_id, person, initials, action, created_at)
            values (${entry.id}, ${shopId}, 'parts', ${order.id}, '', ${text(entry.person, 80)}, ${lineCode(entry.initials)}, ${entry.action}, ${entry.at})
          `;
        }
      }
      for (const decision of data.decisions) {
        await sql`
          insert into shop_decisions (
            id, shop_id, user_id, person, doc_kind, doc_id, doc_label, place, summary,
            phone_text, shop_text, op_id, payload, allow_phone, status, created_at
          ) values (
            ${decision.id}, ${shopId}, ${text(decision.userId, 80) || "restored"}, ${text(decision.person, 80)},
            ${decision.docKind}, ${text(decision.docId, 80)}, ${text(decision.docLabel, 80)}, ${text(decision.place, 80)},
            ${text(decision.summary, 300)}, ${text(decision.phoneText, 300)}, ${text(decision.shopText, 300)},
            ${text(decision.opId, 80)}, ${text(decision.payload, 12_000)}, ${decision.allowPhone}, ${decision.status}, ${decision.createdAt}
          )
        `;
      }
    });
    return loadBoard(shopId, context.userId);
  });

export const resetInvite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    const sql = await getSql();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = inviteCode();
      try {
        await sql`update shops set invite_code = ${code} where id = ${shopId}`;
        return loadBoard(shopId, context.userId);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!message.toLowerCase().includes("invite_code") && !message.toLowerCase().includes("unique")) throw error;
      }
    }
    throw new Error("Could not reset the code. Try again.");
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((userId: string) => {
    const id = text(userId, 80);
    if (!id) throw new Error("Choose a person.");
    return id;
  })
  .handler(async ({ context, data: userId }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    await withTransaction(async (sql) => {
      const rows = await sql<{ user_id: string; role: string }>`
        select user_id, role from shop_members where shop_id = ${shopId} for update
      `;
      const people = rows.map((row) => ({ userId: row.user_id, role: roleOf(row.role) }));
      const error = removeAccessError(context.userId, people, userId);
      if (error) throw new Error(error);
      await sql`delete from shop_members where shop_id = ${shopId} and user_id = ${userId}`;
      await sql`delete from "session" where "userId" = ${userId}`;
      await sql`delete from "account" where "userId" = ${userId} and "providerId" = 'credential'`;
    });
    return loadBoard(shopId, context.userId);
  });

export const addLogin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name: string; email: string; password: string; role: ShopRole }) => {
    const role = parseRole(input?.role);
    return {
      name: text(input?.name, 80),
      email: text(input?.email, 160).toLowerCase(),
      password: typeof input?.password === "string" ? input.password : "",
      role,
    };
  })
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    const userId = await createCredentialUser(data);
    const sql = await getSql();
    const usedRows = await sql<{ short_code: string | null }>`select short_code from shop_members where shop_id = ${shopId}`;
    const code = nextShortCode(data.name, data.email, usedRows.map((row) => String(row.short_code ?? "")));
    try {
      await sql`insert into shop_members (shop_id, user_id, role, short_code) values (${shopId}, ${userId}, ${data.role}, ${code})`;
    } catch (error) {
      await sql`delete from "user" where id = ${userId}`;
      throw error;
    }
    return loadBoard(shopId, context.userId);
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; role: ShopRole }) => {
    const userId = text(input?.userId, 80);
    const role = parseRole(input?.role);
    if (!userId) throw new Error("Choose a person.");
    return { userId, role };
  })
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    await withTransaction(async (sql) => {
      const rows = await sql<{ user_id: string; role: string }>`
        select user_id, role from shop_members where shop_id = ${shopId} for update
      `;
      const people = rows.map((row) => ({ userId: row.user_id, role: roleOf(row.role) }));
      const error = roleChangeError(context.userId, people, data.userId, data.role);
      if (error) throw new Error(error);
      await sql`update shop_members set role = ${data.role} where shop_id = ${shopId} and user_id = ${data.userId}`;
    });
    return loadBoard(shopId, context.userId);
  });

export const setLoginPassword = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; password: string }) => {
    const userId = text(input?.userId, 80);
    if (!userId) throw new Error("Choose a person.");
    return { userId, password: typeof input?.password === "string" ? input.password : "" };
  })
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    const sql = await getSql();
    const rows = await sql<{ user_id: string }>`
      select user_id from shop_members where shop_id = ${shopId} and user_id = ${data.userId} limit 1
    `;
    if (!rows[0]) throw new Error("That person is not in this shop.");
    await setCredentialPassword(data.userId, data.password);
    return loadBoard(shopId, context.userId);
  });

export const readFinancials = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((frame: Frame): Frame => (frame === "days" || frame === "weeks" ? frame : "months"))
  .handler(async ({ context, data: frame }): Promise<{ books: Books; pm: PmBooks }> => {
    const shopId = await requireOwner(context.userId);
    const board = await loadBoard(shopId, context.userId);
    return {
      books: companyBooks(board.jobs, board.partsOrders, frame, new Date(), board.purchaseOrders, board.members),
      pm: pmBooks(board.jobs),
    };
  });

async function rememberCompany(
  shopId: string,
  company: {
    name: string;
    phone: string;
    email: string;
    street: string;
    city?: string;
    state: string;
    zip: string;
    contactName: string;
    contactPhone: string;
  },
): Promise<void> {
  const name = company.name.trim();
  if (!name) return;
  const sql = await getSql();
  const existing = await sql<{ id: string }>`
    select id from companies where shop_id = ${shopId} and lower(name) = lower(${name}) limit 1
  `;
  if (existing[0]) return;
  await sql`
    insert into companies (id, shop_id, name, phone, email, street, city, state, zip, contact_name, contact_phone)
    values (
      ${crypto.randomUUID()}, ${shopId}, ${name}, ${company.phone}, ${company.email}, ${company.street}, ${company.city ?? ""},
      ${company.state}, ${company.zip}, ${company.contactName}, ${company.contactPhone}
    )
  `;
}

export const setMemberCode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; code: string }) => {
    const userId = text(input?.userId, 80);
    const code = text(input?.code, 8).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    if (!userId) throw new Error("Choose a person.");
    if (code.length < 2) throw new Error("Use at least 2 letters.");
    return { userId, code };
  })
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    const sql = await getSql();
    const rows = await sql<{ user_id: string }>`
      select user_id from shop_members where shop_id = ${shopId} and user_id = ${data.userId}
    `;
    if (!rows[0]) throw new Error("That person is not in this shop.");
    const taken = await sql<{ user_id: string }>`
      select user_id from shop_members
      where shop_id = ${shopId} and upper(short_code) = ${data.code} and user_id <> ${data.userId}
    `;
    if (taken[0]) throw new Error("That code is already used.");
    await sql`update shop_members set short_code = ${data.code} where shop_id = ${shopId} and user_id = ${data.userId}`;
    return loadBoard(shopId, context.userId);
  });

export const reportDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: DecisionReport): DecisionReport => ({
    opId: recordId(input?.opId, "Change"),
    docKind: input?.docKind === "po" ? "po" : "job",
    docId: recordId(input?.docId, "Record"),
    docLabel: text(input?.docLabel, 40),
    place: text(input?.place, 40),
    summary: text(input?.summary, 300),
    phoneText: text(input?.phoneText, 300),
    shopText: text(input?.shopText, 300),
    allowPhone: input?.allowPhone === true,
    payload: text(input?.payload, 12_000),
  }))
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const person = await personName(shopId, context.userId);
    await sql`
      insert into shop_decisions (
        id, shop_id, user_id, person, doc_kind, doc_id, doc_label, place, summary,
        phone_text, shop_text, op_id, payload, allow_phone
      ) values (
        ${data.opId}, ${shopId}, ${context.userId}, ${person}, ${data.docKind}, ${data.docId}, ${data.docLabel},
        ${data.place}, ${data.summary}, ${data.phoneText}, ${data.shopText}, ${data.opId}, ${data.payload}, ${data.allowPhone}
      )
      on conflict (shop_id, op_id) where op_id <> '' do nothing
    `;
  });

export const myResolutions = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ShopDecision[]> => {
    const shopId = await shopIdFor(context.userId);
    if (!shopId) return [];
    const sql = await getSql();
    const rows = await sql<Record<string, unknown>>`
      select id, user_id, person, doc_kind, doc_id, doc_label, place, summary, phone_text, shop_text, allow_phone, status, op_id
      from shop_decisions
      where shop_id = ${shopId} and user_id = ${context.userId} and status in ('phone', 'shop')
    `;
    return rows.map(decisionOf);
  });

export const acknowledgeDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => recordId(id, "Decision"))
  .handler(async ({ context, data: id }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    await sql`
      update shop_decisions set status = 'done'
      where id = ${id} and shop_id = ${shopId} and user_id = ${context.userId} and status in ('phone', 'shop')
    `;
  });

export const dismissDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((opId: string) => recordId(opId, "Change"))
  .handler(async ({ context, data: opId }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const member = await membershipFor(context.userId);
    await sql`
      update shop_decisions set status = 'done'
      where shop_id = ${shopId} and op_id = ${opId} and status = 'open'
        and (${member?.role === "owner"} or user_id = ${context.userId})
    `;
  });

async function changeCameFromTech(shopId: string, userId: string): Promise<boolean> {
  if (!userId) return false;
  const sql = await getSql();
  const rows = await sql<{ role: string }>`
    select role from shop_members where shop_id = ${shopId} and user_id = ${userId}
  `;
  if (!rows[0]) return false;
  return roleOf(rows[0].role) === "tech";
}

function chargedFlag(value: unknown): boolean {
  return value === true || value === 1 || value === "t" || value === "true";
}

async function applyDecisionPayload(shopId: string, payloadText: string, fromTech: boolean): Promise<void> {
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(payloadText) as Record<string, unknown>;
  } catch {
    throw new Error("That change could not be read.");
  }
  const sql = await getSql();
  const kind = String(payload.kind ?? "");
  const jobId = recordId(payload.jobId, "Work order");
  if (kind === "notes") {
    const updated = await sql<{ id: string }>`
      update jobs set work_notes = ${text(payload.workNotes, 4000)}
      where id = ${jobId} and shop_id = ${shopId} and status in ('new', 'pending')
      returning id
    `;
    if (!updated[0]) throw new Error("That work order is closed. Dismiss this instead.");
    return;
  }
  if (kind === "labor-save") {
    const line = payload.line as { id?: string; description?: string; hours?: number; rate?: number; addedBy?: string };
    const lineId = recordId(line?.id, "Labor line");
    const code = lineCode(line?.addedBy);
    const current = await sql<{ rate: number }>`
      select l.rate from labor_lines l
      join jobs j on j.id = l.job_id
      where l.id = ${lineId} and l.job_id = ${jobId} and j.shop_id = ${shopId} and j.status in ('new', 'pending')
    `;
    if (!current[0]) throw new Error("That labor line is not on the shop yet.");
    const rate = laborRateAfterDecision(Number(current[0].rate), rateField(line?.rate), fromTech);
    const updated = await sql<{ id: string }>`
      update labor_lines l set
        description = ${text(line?.description, MAX_NOTE)}, hours = ${hoursField(line?.hours)}, rate = ${rate},
        added_by = case when ${code} <> '' then ${code} else l.added_by end
      from jobs j
      where l.id = ${lineId} and l.job_id = ${jobId}
        and j.id = l.job_id and j.shop_id = ${shopId} and j.status in ('new', 'pending')
      returning l.id
    `;
    if (!updated[0]) throw new Error("That labor line is not on the shop yet.");
    return;
  }
  if (kind === "labor-remove") {
    await sql`
      delete from labor_lines l using jobs j
      where l.id = ${recordId(payload.lineId, "Labor line")} and l.job_id = ${jobId}
        and j.id = l.job_id and j.shop_id = ${shopId} and j.status in ('new', 'pending')
    `;
    return;
  }
  if (kind === "part-save") {
    const line = payload.line as { id?: string; partNumber?: string; description?: string; qty?: number; price?: number; addedBy?: string; noCharge?: boolean; taxable?: boolean };
    const lineId = recordId(line?.id, "Part line");
    const code = lineCode(line?.addedBy);
    const current = await sql<{ price: number; no_charge: unknown }>`
      select p.price, p.no_charge from part_lines p
      join jobs j on j.id = p.job_id
      where p.id = ${lineId} and p.job_id = ${jobId} and j.shop_id = ${shopId} and j.status in ('new', 'pending')
    `;
    if (!current[0]) throw new Error("That part is not on the shop yet.");
    const money = partMoneyAfterDecision(
      { price: Number(current[0].price), noCharge: chargedFlag(current[0].no_charge) },
      { price: clampNumber(line?.price, MAX_MONEY), noCharge: line?.noCharge === true },
      fromTech,
    );
    const updated = await sql<{ id: string }>`
      update part_lines p set
        part_number = ${text(line?.partNumber, 80)}, description = ${text(line?.description, 200)},
        qty = ${clampNumber(line?.qty, MAX_QTY)}, price = ${money.price}, no_charge = ${money.noCharge},
        taxable = case when ${typeof line?.taxable === "boolean"} then ${line?.taxable === true} else p.taxable end,
        added_by = case when ${code} <> '' then ${code} else p.added_by end
      from jobs j
      where p.id = ${lineId} and p.job_id = ${jobId}
        and j.id = p.job_id and j.shop_id = ${shopId} and j.status in ('new', 'pending')
      returning p.id
    `;
    if (!updated[0]) throw new Error("That part is not on the shop yet.");
    return;
  }
  if (kind === "part-remove") {
    await sql`
      delete from part_lines p using jobs j
      where p.id = ${recordId(payload.lineId, "Part line")} and p.job_id = ${jobId}
        and j.id = p.job_id and j.shop_id = ${shopId} and j.status in ('new', 'pending')
    `;
    return;
  }
  throw new Error("That change cannot be applied.");
}

export const resolveDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; choice: "phone" | "shop" }) => ({
    id: recordId(input?.id, "Decision"),
    choice: input?.choice === "phone" ? "phone" as const : "shop" as const,
  }))
  .handler(async ({ context, data }): Promise<ShopBoard> => {
    const shopId = await requireOwner(context.userId);
    const sql = await getSql();
    const rows = await sql<Record<string, unknown>>`
      select id, user_id, payload, allow_phone, status from shop_decisions where id = ${data.id} and shop_id = ${shopId}
    `;
    const row = rows[0];
    if (!row) throw new Error("That decision is no longer open.");
    if (String(row.status) !== "open") return loadBoard(shopId, context.userId);
    const allow = row.allow_phone === true || row.allow_phone === 1 || row.allow_phone === "t" || row.allow_phone === "true";
    if (data.choice === "phone") {
      if (!allow) throw new Error("That one can't be overwritten. Dismiss it.");
      await applyDecisionPayload(shopId, String(row.payload ?? ""), await changeCameFromTech(shopId, String(row.user_id ?? "")));
    }
    await sql`update shop_decisions set status = ${data.choice} where id = ${data.id} and shop_id = ${shopId} and status = 'open'`;
    return loadBoard(shopId, context.userId);
  });



export const saveNonBillable = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { day: string; hours: number; description: string }) => data)
  .handler(async ({ context, data }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const id = crypto.randomUUID();
    const hours = Math.max(0, Number(data.hours) || 0);
    const description = String(data.description || "").trim().slice(0, 500);
    const day = String(data.day || "").slice(0, 10);
    if (!day || hours <= 0 || !description) throw new Error("Enter a day, hours, and a description.");
    await sql`
      insert into non_billable (id, shop_id, user_id, day, hours, description)
      values (${id}, ${shopId}, ${context.userId}, ${day}, ${hours}, ${description})
      on conflict (shop_id, user_id, day) do update
      set hours = excluded.hours, description = excluded.description
    `;
    return { id, day, hours, description };
  });

export const listNonBillable = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const shopId = await requireShop(context.userId);
    const sql = await getSql();
    const rows = await sql<{ id: string; user_id: string; day: string; hours: number; description: string; created_at: string }>`
      select id, user_id, day, hours, description, created_at
      from non_billable
      where shop_id = ${shopId}
      order by day desc, created_at desc
      limit 500
    `;
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      day: row.day,
      hours: Number(row.hours),
      description: row.description,
      createdAt: row.created_at,
    }));
  });

export const updateNonBillable = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { id: string; hours: number; description: string }) => data)
  .handler(async ({ context, data }) => {
    const shopId = await requireOwner(context.userId);
    const sql = await getSql();
    const hours = Math.max(0, Number(data.hours) || 0);
    const description = String(data.description || "").trim().slice(0, 500);
    if (!data.id || hours <= 0 || !description) throw new Error("Enter hours and a description.");
    await sql`
      update non_billable
      set hours = ${hours}, description = ${description}
      where id = ${data.id} and shop_id = ${shopId}
    `;
    return { ok: true };
  });
