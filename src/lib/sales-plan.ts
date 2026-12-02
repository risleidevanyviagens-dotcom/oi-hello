import { z } from "zod";
import type { AIRequest, AIResponse } from "./ai-contract";

export const needs = [
  "Preciso fazer dinheiro hoje",
  "Tenho produtos parados no estoque",
  "Preciso conseguir novas clientes",
  "Quero receber mais encomendas",
  "Minhas vendas estão fracas",
  "Quero recuperar clientes antigas",
  "Não sei o que postar para vender",
] as const;
export type SalesProduct = {
  id: string;
  name: string;
  price: string;
  cost: string;
  stock: string;
  status: string;
  deadline: string;
  description: string;
};
export type SalesBrief = {
  need: string;
  goal: string;
  deadline: string;
  channel: "WhatsApp" | "Instagram";
  discount: boolean;
  gift: boolean;
  products: SalesProduct[];
};
export type SalesPlan = {
  strategy: string;
  productId: string;
  offer: string;
  tasks: string[];
  message: string;
  stories: string[];
  approach: string;
  closing: string;
};
export type SalesProvider = (brief: SalesBrief) => Promise<SalesPlan>;
export const salesInstructions =
  "Mentora de vendas de artesanato brasileiro. Use somente dados fornecidos. Sugira produtos disponíveis, quantidades, oferta com custos verificados, tarefas específicas, mensagens, stories, abordagem e fechamento. Não prometa vendas, não invente estoque, prazos, benefícios ou escassez. Respeite consentimento de contato. Diferencie faturamento de lucro e encomendas de pronta entrega.";
export const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function targetUnits(goal: number, price: number) {
  return Number.isFinite(goal) && Number.isFinite(price) && goal > 0 && price > 0
    ? Math.ceil(goal / price)
    : null;
}
export function progress(goal: number, sales: number[]) {
  const total = sales.reduce((a, b) => a + b, 0);
  return {
    total,
    remaining: Math.max(0, goal - total),
    percent: goal > 0 ? (total / goal) * 100 : 0,
  };
}
export function localPlan(b: SalesBrief, variant = 0): SalesPlan {
  const eligible = b.products.filter(
    (p) =>
      Number(p.price) > 0 &&
      (p.status === "Sob encomenda" || (Number(p.stock) > 0 && p.status !== "Indisponível")),
  );
  const ranked = [...eligible].sort(
    (a, c) =>
      Number(c.status === "Pronta entrega") - Number(a.status === "Pronta entrega") ||
      Number(c.stock) * Number(c.price) - Number(a.stock) * Number(a.price),
  );
  const p = ranked[variant % Math.max(1, ranked.length)];
  if (!p) throw Error("Selecione um produto disponível com preço de venda válido.");
  const units = targetUnits(Number(b.goal), Number(p.price));
  if (!units) throw Error("Informe uma meta válida.");
  const stock = Number(p.stock) || 0,
    order = p.status === "Sob encomenda";
  const strategies = [
    "Priorize uma oferta de pronta entrega e contatos que já demonstraram interesse.",
    "Mostre os produtos disponíveis e destaque a pronta entrega.",
    "Publique uma apresentação do produto e convide novas interessadas a conversar.",
    "Mostre as opções de encomenda e confirme o prazo antes de aceitar pedidos.",
    "Retome a divulgação com uma demonstração do produto e acompanhamento das interessadas.",
    "Retome contato individual com clientes antigas que aceitam mensagens.",
    "Publique uma foto real, explique o diferencial e convide para conversar.",
  ];
  const strategy = strategies[needs.indexOf(b.need as (typeof needs)[number])] || strategies[0];
  const price = money(Number(p.price));
  const availability = order
    ? "Sob encomenda" + (p.deadline ? " — prazo: " + p.deadline : "; confirme o prazo")
    : "Estoque informado: " + stock;
  const offer =
    b.discount || b.gift
      ? "Simule " +
        (b.discount ? "um desconto" : "um brinde") +
        " em Criar Ofertas antes de anunciar. Só publique após verificar o lucro."
      : "Divulgue pelo preço atual, sem desconto.";
  const facts = [p.name, p.description, price, availability].filter(Boolean).join("\n");
  return {
    productId: p.id,
    strategy:
      strategy +
      " Meta: " +
      units +
      " unidade(s) a " +
      price +
      ". " +
      (!order && units > stock
        ? "O estoque deste produto não cobre a meta; combine outros produtos disponíveis."
        : order
          ? "Confirme capacidade e recebimento dentro do prazo da meta."
          : "Confira o estoque antes de confirmar cada venda."),
    offer,
    tasks: [
      "Confira a disponibilidade e o preço de " + p.name + ".",
      "Prepare uma foto real no Estúdio de Divulgação.",
      "Publique a mensagem " +
        (b.channel === "WhatsApp" ? "no status do WhatsApp" : "no Instagram") +
        ".",
      "Envie a abordagem individual apenas a contatos que aceitam mensagens.",
      "Responda dúvidas, confirme condições e registre cada venda.",
    ],
    message:
      "Conheça " + p.name + "!\n\n" + facts + "\n\nQuer saber mais? Me chame para conversar.",
    stories: [
      "Mostre uma foto real de " + p.name + ".",
      p.description || "Mostre os detalhes reais do acabamento.",
      price + " — " + availability,
      "Quer saber mais? Envie uma mensagem.",
    ],
    approach:
      "Olá! Tudo bem? Posso te apresentar " + p.name + "? Se tiver interesse, envio os detalhes.",
    closing:
      "Posso confirmar seu pedido de " +
      p.name +
      "? Vamos conferir quantidade, valor, prazo e pagamento antes de finalizar.",
  };
}

const planSchema = z
  .object({
    strategy: z.string().trim().min(1).max(4000),
    productId: z.string().min(1),
    offer: z.string().trim().min(1).max(4000),
    tasks: z.array(z.string().trim().min(1).max(1000)).min(1).max(20),
    message: z.string().trim().min(1).max(4000),
    stories: z.array(z.string().trim().min(1).max(1000)).min(1).max(20),
    approach: z.string().trim().min(1).max(4000),
    closing: z.string().trim().min(1).max(4000),
  })
  .strict();

export async function generateSalesAI(
  brief: SalesBrief,
  send: (data: AIRequest) => Promise<AIResponse>,
  variant = 0,
  requestId: () => string = () => crypto.randomUUID(),
): Promise<SalesPlan> {
  if (!brief.deadline || !Number.isFinite(Number(brief.goal)) || Number(brief.goal) <= 0)
    throw Error("Informe a meta e o prazo.");
  const products = brief.products.filter(
    (p) =>
      p.id &&
      p.name.trim() &&
      Number.isFinite(Number(p.price)) &&
      Number(p.price) > 0 &&
      (p.status === "Sob encomenda" ||
        (p.status === "Pronta entrega" &&
          Number.isInteger(Number(p.stock)) &&
          Number(p.stock) > 0)),
  );
  if (!products.length || products.length > 20)
    throw Error("Selecione de 1 a 20 produtos disponíveis com preço válido.");
  const payload = JSON.stringify({
    ...brief,
    products,
    variant,
    instructions: salesInstructions,
    format:
      "Retorne apenas JSON com strategy, productId, offer, tasks (lista), message, stories (lista), approach, closing. Use os dados deste briefing em vez de valores antigos do cadastro. Não anuncie desconto ou brinde sem validar o lucro em Criar Ofertas.",
  });
  if (payload.length > 12000) throw Error("Reduza a descrição dos produtos selecionados.");
  const response = await send({
    operation: "sales-today",
    requestId: requestId(),
    productIds: [...new Set(products.map((p) => p.id))],
    brief: payload,
  });
  if (response.status !== "ok") throw Error(response.message);
  if (response.result.kind !== "text") throw Error("Estratégia inválida.");
  let plan: SalesPlan;
  try {
    plan = planSchema.parse(JSON.parse(response.result.text));
  } catch {
    throw Error("A IA não retornou uma estratégia válida.");
  }
  if (!products.some((p) => p.id === plan.productId)) throw Error("Produto indisponível.");
  return plan;
}
