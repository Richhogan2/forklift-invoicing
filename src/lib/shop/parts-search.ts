import type { PartsOrder, PartsStatus } from "./types.ts";

export type PartsStatusFilter = PartsStatus | "all";

function digits(value: string) {
  return value.replace(/\D/g, "");
}

function phoneHits(order: PartsOrder, query: string) {
  const typed = query.trim().toLowerCase();
  if (!typed) return true;
  const phones = [order.phone, order.contactPhone];
  const compact = typed.replace(/[\s().-]/g, "");
  if (compact && digits(compact) === compact) {
    if (compact.length < 3) return true;
    return phones.some((phone) => digits(phone).includes(compact));
  }
  return phones.some((phone) => phone.toLowerCase().includes(typed));
}

export function filterPartsOrders(
  orders: PartsOrder[],
  company: string,
  person: string,
  phone: string,
  status: PartsStatusFilter,
): PartsOrder[] {
  const companyQuery = company.trim().toLowerCase();
  const personQuery = person.trim().toLowerCase();
  return orders.filter((order) => {
    if (companyQuery && !order.companyName.toLowerCase().includes(companyQuery)) return false;
    if (personQuery && !order.contactName.toLowerCase().includes(personQuery)) return false;
    if (!phoneHits(order, phone)) return false;
    if (status !== "all" && order.status !== status) return false;
    return true;
  });
}
