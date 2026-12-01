export type Pricing = {
  materials: string;
  minutes: string;
  hourly: string;
  indirect: string;
  other: string;
  margin: string;
  fees: string;
};
export const initialPricing: Pricing = {
  materials: "",
  minutes: "",
  hourly: "",
  indirect: "",
  other: "",
  margin: "",
  fees: "",
};
export function calculate(p: Pricing) {
  const required = [p.materials, p.margin];
  const values = Object.values(p);
  if (
    required.some((v) => !v.trim()) ||
    values.some((v) => !Number.isFinite(Number(v)) || Number(v) < 0)
  )
    return null;
  const minutes = Number(p.minutes),
    hourly = Number(p.hourly);
  if (!Number.isInteger(minutes) || (minutes > 0 && !p.hourly.trim())) return null;
  const materials = Number(p.materials),
    labor = (minutes / 60) * hourly,
    additional = Number(p.indirect) + Number(p.other);
  const cost = materials + labor + additional,
    fees = Number(p.fees) / 100,
    margin = Number(p.margin) / 100;
  if (cost <= 0 || fees + margin >= 1 || !Number.isFinite(cost)) return null;
  const price = Math.ceil((cost / (1 - fees - margin)) * 100 - 1e-9) / 100;
  if (!Number.isFinite(price) || price <= 0) return null;
  const profit = price * (1 - fees) - cost;
  return { materials, labor, additional, cost, price, profit, margin: (profit / price) * 100 };
}
