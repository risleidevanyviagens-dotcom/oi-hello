export const offerTypes = [
  "Desconto em porcentagem",
  "Desconto em reais",
  "Preço promocional",
  "Combo de produtos",
  "Compre mais e pague menos",
  "Compre e ganhe um brinde",
] as const;
export type OfferType = (typeof offerTypes)[number];
export type OfferSeed = {
  productId?: string;
  name: string;
  cost: number;
  price: number;
  fees: number;
};
export type OfferItem = {
  id: string;
  name: string;
  photo: string;
  price: string;
  cost: string;
  qty: string;
};
export type OfferDraft = {
  type: OfferType;
  main: OfferItem;
  extra: OfferItem;
  amount: string;
  payQty: string;
  fees: string;
  available: string;
  deadline: string;
  conditions: string;
};
export const emptyItem: OfferItem = { id: "", name: "", photo: "", price: "", cost: "", qty: "1" };
export const initialOffer: OfferDraft = {
  type: offerTypes[0],
  main: emptyItem,
  extra: emptyItem,
  amount: "",
  payQty: "",
  fees: "",
  available: "",
  deadline: "",
  conditions: "",
};
const num = (s: string) =>
  s.trim() !== "" && Number.isFinite(Number(s)) && Number(s) >= 0 ? Number(s) : null;
const qty = (s: string) => {
  const n = num(s);
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
};
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function calculateOffer(d: OfferDraft) {
  const combo = d.type === offerTypes[3],
    multi = d.type === offerTypes[4],
    gift = d.type === offerTypes[5];
  const q = multi ? qty(d.main.qty) : 1,
    extraQ = combo || gift ? qty(d.extra.qty) : 0;
  const price = num(d.main.price),
    extraPrice = combo || gift ? num(d.extra.price) : 0;
  const amount = num(d.amount),
    pay = qty(d.payQty),
    fees = d.fees.trim() === "" ? 0 : num(d.fees);
  if (
    q === null ||
    extraQ === null ||
    price === null ||
    fees === null ||
    fees >= 100 ||
    ((combo || gift) && !d.extra.name.trim())
  )
    return null;
  if (combo && extraPrice === null) return null;
  const original = extraPrice === null ? null : round(price * q + extraPrice * extraQ);
  let promo: number;
  if (gift) promo = price;
  else if (multi) {
    if (pay === null || pay >= q) return null;
    promo = price * pay;
  } else {
    if (amount === null || original === null) return null;
    if (d.type === offerTypes[0]) {
      if (amount > 100) return null;
      promo = original * (1 - amount / 100);
    } else if (d.type === offerTypes[1]) promo = original - amount;
    else promo = amount;
  }
  if (!Number.isFinite(promo) || promo < 0 || (original !== null && round(promo) > original))
    return null;
  promo = round(promo);
  const c = num(d.main.cost),
    ec = combo || gift ? num(d.extra.cost) : 0;
  const cost = c === null || ec === null ? null : round(c * q + ec * extraQ);
  const profit = cost === null ? null : round(promo * (1 - fees / 100) - cost);
  return {
    original,
    promo,
    savings: original === null ? null : round(original - promo),
    cost,
    profit,
    margin: profit === null || promo === 0 ? null : (profit / promo) * 100,
  };
}
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function offerMessage(d: OfferDraft, r: NonNullable<ReturnType<typeof calculateOffer>>) {
  const combo = d.type === offerTypes[3],
    multi = d.type === offerTypes[4],
    gift = d.type === offerTypes[5];
  return [
    "OFERTA ESPECIAL",
    multi ? d.main.qty + " unidades de " + d.main.name + " — pague " + d.payQty : d.main.name,
    combo ? "+ " + d.extra.qty + " × " + d.extra.name : "",
    gift ? "Brinde: " + d.extra.qty + " × " + d.extra.name : "",
    r.original !== null ? "Valor original: " + brl(r.original) : "",
    "Valor promocional: " + brl(r.promo),
    r.savings !== null && r.savings > 0 ? "Economize " + brl(r.savings) : "",
    d.available ? "Quantidade disponível: " + d.available : "",
    d.deadline ? "Válida até " + d.deadline.split("-").reverse().join("/") : "",
    d.conditions,
    "Entre em contato para aproveitar!",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function generateOfferAI(
  draft: OfferDraft,
  send: (data: import("./ai-contract").AIRequest) => Promise<import("./ai-contract").AIResponse>,
  requestId: () => string = () => crypto.randomUUID(),
): Promise<string> {
  const result = calculateOffer(draft);
  if (!result || !draft.main.name.trim()) throw Error("Preencha uma oferta válida.");
  if (draft.available && qty(draft.available) === null)
    throw Error("Informe uma quantidade disponível válida.");
  const extra = draft.type === offerTypes[3] || draft.type === offerTypes[5];
  const brief = JSON.stringify({
    type: draft.type,
    terms: offerMessage(draft, result),
    profit: result.profit,
    margin: result.margin,
    task: "Sugira divulgação e estratégia sem modificar os valores ou expor custos internos.",
  });
  if (brief.length > 12000) throw Error("Reduza as condições da oferta.");
  const response = await send({
    operation: "offers",
    requestId: requestId(),
    productIds: [...new Set([draft.main.id, extra ? draft.extra.id : ""].filter(Boolean))],
    brief,
  });
  if (response.status !== "ok") throw Error(response.message);
  if (response.result.kind !== "text" || !response.result.text.trim())
    throw Error("A IA não retornou uma sugestão válida.");
  return response.result.text.trim();
}
