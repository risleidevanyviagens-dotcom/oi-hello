export type Client = Record<string, string>;
export const classifications = [
  "Potencial cliente",
  "Aguardando resposta",
  "Aguardando fechamento",
  "Cliente ativa",
  "Cliente recorrente",
  "Cliente inativa",
  "Não deseja contato",
];
const legacy: Record<string, string> = {
  "Nova cliente": "Potencial cliente",
  Interessada: "Potencial cliente",
  "Cliente antiga": "Cliente inativa",
  "Cliente frequente": "Cliente recorrente",
  "Pediu orçamento": "Aguardando resposta",
  "Aguardando pagamento": "Aguardando fechamento",
  "Compra realizada": "Cliente ativa",
};
export function normalizeClient(c: Client): Client {
  return { ...c, status: legacy[c.status] || c.status || classifications[0] };
}
export function opportunities(c: Client, today: string) {
  if (c.status === "Não deseja contato") return [];
  const days = (s: string) => (s ? (Date.parse(today) - Date.parse(s)) / 86400000 : NaN);
  const age = days(c.lastPurchase);
  return [
    age >= 90 ? "Sem comprar há 90 dias ou mais" : "",
    c.status === "Aguardando resposta" ? "Orçamento ou contato aguardando resposta" : "",
    c.interest?.trim() ? "Interesse em produto" : "",
    c.birthday?.slice(5, 7) === today.slice(5, 7) ? "Aniversariante do mês" : "",
    age >= 30 && ["Cliente ativa", "Cliente recorrente", "Cliente inativa"].includes(c.status)
      ? "Possível recompra"
      : "",
    c.nextContact && c.nextContact <= today ? "Contato pendente" : "",
  ].filter(Boolean);
}
export function addPurchase(
  c: Client,
  date: string,
  products: string,
  amount: number,
  notes: string,
): Client {
  if (!date || !products.trim() || !Number.isFinite(amount) || amount <= 0)
    throw Error("Informe data, produtos e valor positivo.");
  let history = [];
  try {
    history = JSON.parse(c.history || "[]");
    if (!Array.isArray(history)) history = [];
  } catch {
    /* legacy */
  }
  return {
    ...c,
    lastPurchase: [c.lastPurchase || "", date].sort().pop()!,
    purchased: [c.purchased, products.trim()].filter(Boolean).join("; "),
    total: String(Math.round(((Number(c.total) || 0) + amount) * 100) / 100),
    history: JSON.stringify([
      ...history,
      {
        date,
        kind: "Compra",
        detail: products.trim() + " — R$ " + amount.toFixed(2) + (notes ? " — " + notes : ""),
      },
    ]),
  };
}
