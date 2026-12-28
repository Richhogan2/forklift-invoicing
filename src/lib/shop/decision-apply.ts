export function laborRateAfterDecision(currentRate: number, phoneRate: number, fromTech: boolean): number {
  return fromTech ? currentRate : phoneRate;
}

export function partMoneyAfterDecision(
  current: { price: number; noCharge: boolean },
  phone: { price: number; noCharge: boolean },
  fromTech: boolean,
): { price: number; noCharge: boolean } {
  if (fromTech) return { price: current.price, noCharge: current.noCharge };
  if (phone.noCharge) return { price: 0, noCharge: true };
  return { price: phone.price, noCharge: false };
}

export function voidConfirmText(sentToQuickBooks: boolean): string {
  const base = "Void this invoice? It stays on the record.";
  if (!sentToQuickBooks) return base;
  return `${base} It was already sent to QuickBooks, so void it there too. This will not remove it from QuickBooks.`;
}
