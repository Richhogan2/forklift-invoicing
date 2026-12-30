import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import type { NewPartsOrderInput } from "./types.ts";
import { duplicateOrderNumber, insertPartsOrder } from "./parts-order-write.ts";

function asSql(queryable: { query: (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }): Sql {
  const run = async <T>(text: string, params: unknown[] = []) => (await queryable.query(text, params)).rows as T[];
  const sql = (async <T>(strings: TemplateStringsArray, ...values: unknown[]) => {
    let text = strings[0];
    for (let index = 0; index < values.length; index += 1) text += `$${index + 1}${strings[index + 1]}`;
    return run<T>(text, values);
  }) as Sql;
  sql.query = run;
  return sql;
}

function order(id: string, lineId: string): NewPartsOrderInput {
  return {
    companyName: "Sample Co",
    phone: "",
    email: "",
    street: "",
    state: "",
    zip: "",
    contactName: "",
    contactPhone: "",
    truckMake: "",
    truckModel: "",
    truckSerial: "",
    truckSubId: "",
    truckMast: "",
    truckEngineMake: "",
    truckEngineSize: "",
    paymentType: "cash",
    paymentDetail: "cod",
    status: "not_ordered",
    lines: [{ id: lineId, partNumber: "SEAL", description: "Seal", qty: 1, price: 12, cost: 8, markup: 0, supplier: "TVH" }],
  };
}

async function database() {
  const db = new PGlite();
  await db.exec(`
    create table shops (id text primary key, name text not null default '');
    create table parts_orders (
      id text primary key,
      shop_id text not null references shops (id),
      number integer not null,
      company_name text not null,
      phone text not null default '',
      email text not null default '',
      street text not null default '',
      city text not null default '',
      state text not null default '',
      zip text not null default '',
      contact_name text not null default '',
      contact_phone text not null default '',
      truck_make text not null default '',
      truck_model text not null default '',
      truck_serial text not null default '',
      truck_sub_id text not null default '',
      truck_mast text not null default '',
      truck_engine_make text not null default '',
      truck_engine_size text not null default '',
      part_description text not null,
      part_number text not null default '',
      part_price double precision not null,
      payment_type text not null,
      payment_detail text not null,
      order_status text not null,
      creator_initials text not null default '',
      created_at timestamptz not null default now(),
      unique (shop_id, number)
    );
    create table parts_order_lines (
      id text primary key,
      parts_order_id text not null references parts_orders (id),
      position integer not null,
      part_number text not null default '',
      description text not null default '',
      qty double precision not null default 1,
      price double precision not null default 0,
      cost double precision not null default 0,
      markup double precision not null default 0,
      supplier text not null default ''
    );
  `);
  await db.query("insert into shops (id, name) values ('shop-1', 'Test')");
  return db;
}

test("two parts orders saved together get different numbers, and a failed save keeps none", async () => {
  const db = await database();
  const first = await db.transaction(async (tx) => insertPartsOrder(asSql(tx), "shop-1", "order-1", order("order-1", "line-1")));
  const second = await db.transaction(async (tx) => insertPartsOrder(asSql(tx), "shop-1", "order-2", order("order-2", "line-2")));
  assert.equal(first.number, 1001);
  assert.equal(second.number, 1002);
  const rows = await db.query<{ n: number }>("select count(*)::int as n from parts_orders");
  assert.equal(Number(rows.rows[0].n), 2);
  const lines = await db.query<{ supplier: string }>("select supplier from parts_order_lines where id = 'line-1'");
  assert.equal(lines.rows[0].supplier, "TVH");

  await assert.rejects(
    db.transaction(async (tx) => {
      await insertPartsOrder(asSql(tx), "shop-1", "order-3", order("order-3", "line-3"));
      throw new Error("line failed");
    }),
  );
  const after = await db.query<{ n: number }>("select count(*)::int as n from parts_orders");
  assert.equal(Number(after.rows[0].n), 2);
  assert.equal(duplicateOrderNumber(new Error("duplicate key value violates unique constraint")), true);
  await db.close();
});

test("two overlapping parts orders cannot take the same number", async () => {
  const db = await database();
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = db.transaction(async (tx) => {
    await tx.query("select id from shops where id = $1 for update", ["shop-1"]);
    await hold;
    return insertPartsOrder(asSql(tx), "shop-1", "order-1", order("order-1", "line-1"));
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  const second = db.transaction(async (tx) => insertPartsOrder(asSql(tx), "shop-1", "order-2", order("order-2", "line-2")));
  release();
  const saved = await Promise.race([
    Promise.all([first, second]),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("lock wait timed out")), 4000)),
  ]);
  const numbers = saved.map((item) => item.number).sort((a, b) => a - b);
  assert.deepEqual(numbers, [1001, 1002]);
  await db.close();
});
