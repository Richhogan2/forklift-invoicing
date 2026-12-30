import type { Sql } from "@/lib/db";
import type { NewPartsOrderInput } from "@/lib/shop/types";

export async function insertPartsOrder(
  sql: Sql,
  shopId: string,
  id: string,
  data: NewPartsOrderInput,
  initials = "",
): Promise<{ number: number; createdAt: unknown }> {
  const first = data.lines[0];
  if (!first) throw new Error("Add a part.");
  await sql`select id from shops where id = ${shopId} for update`;
  const rows = await sql<{ number: unknown; created_at: unknown }>`
    with next as (
      select coalesce(max(number), 1000) + 1 as number from parts_orders where shop_id = ${shopId}
    )
    insert into parts_orders (
      id, shop_id, number, company_name, phone, email, street, city, state, zip, contact_name, contact_phone,
      truck_make, truck_model, truck_serial, truck_sub_id, truck_mast, truck_engine_make, truck_engine_size,
      part_description, part_number, part_price, payment_type, payment_detail, order_status, creator_initials
    )
    select ${id}, ${shopId}, next.number, ${data.companyName}, ${data.phone}, ${data.email}, ${data.street},
           ${data.city ?? ""}, ${data.state}, ${data.zip}, ${data.contactName}, ${data.contactPhone},
           ${data.truckMake}, ${data.truckModel}, ${data.truckSerial}, ${data.truckSubId}, ${data.truckMast},
           ${data.truckEngineMake}, ${data.truckEngineSize}, ${first.description}, ${first.partNumber},
           ${first.price}, ${data.paymentType}, ${data.paymentDetail}, ${data.status}, ${initials}
    from next
    returning number, created_at
  `;
  const row = rows[0];
  if (!row) throw new Error("Could not finalize the parts order.");
  for (let index = 0; index < data.lines.length; index += 1) {
    const line = data.lines[index];
    await sql`
      insert into parts_order_lines (id, parts_order_id, position, part_number, description, qty, price, cost, markup, supplier)
      values (${line.id}, ${id}, ${index}, ${line.partNumber}, ${line.description}, ${line.qty}, ${line.price}, ${line.cost}, ${line.markup}, ${line.supplier})
    `;
  }
  const number = Number(row.number);
  if (!Number.isFinite(number)) throw new Error("Could not finalize the parts order.");
  return { number, createdAt: row.created_at };
}

export function duplicateOrderNumber(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error ?? "");
  return /unique|duplicate/i.test(text);
}
