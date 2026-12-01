export type Discount = { kind: "percent" | "fixed"; value: number };
export function discountedAmount(priceCents: number, discount: Discount): number {
  if (
    !Number.isSafeInteger(priceCents) ||
    priceCents < 0 ||
    !Number.isSafeInteger(discount.value) ||
    discount.value <= 0
  )
    throw Error("Valor inválido.");
  if (discount.kind === "percent") {
    if (discount.value > 100) throw Error("Desconto inválido.");
    return priceCents - Number((BigInt(priceCents) * BigInt(discount.value)) / 100n);
  }
  if (discount.kind !== "fixed") throw Error("Desconto inválido.");
  return Math.max(0, priceCents - discount.value);
}
export type FinancialEntry = {
  id: string;
  kind: "payment" | "refund" | "chargeback";
  status: "confirmed" | "pending" | "failed";
  amountCents: number;
  currency: "BRL";
};
// Input must be canonical, reconciled ledger rows for the selected period, not raw webhook events.
export function summarizePayments(entries: readonly FinancialEntry[]) {
  const seen = new Set<string>();
  let gross = 0,
    refunds = 0,
    chargebacks = 0;
  for (const e of entries) {
    if (e.status !== "confirmed") continue;
    if (
      !e.id ||
      seen.has(e.id) ||
      e.currency !== "BRL" ||
      !Number.isSafeInteger(e.amountCents) ||
      e.amountCents <= 0
    )
      throw Error("Registro financeiro inválido ou duplicado.");
    seen.add(e.id);
    if (e.kind === "payment") gross += e.amountCents;
    else if (e.kind === "refund") refunds += e.amountCents;
    else if (e.kind === "chargeback") chargebacks += e.amountCents;
    else throw Error("Tipo inválido.");
    if (![gross, refunds, chargebacks].every(Number.isSafeInteger)) throw Error("Total inválido.");
  }
  const net = gross - refunds - chargebacks;
  if (!Number.isSafeInteger(net)) throw Error("Total inválido.");
  return { gross, refunds, chargebacks, net };
}
