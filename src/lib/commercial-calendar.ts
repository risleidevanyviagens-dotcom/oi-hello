import { z } from "zod";
import type { AIRequest, AIResponse } from "./ai-contract";

export type Occasion = {
  id: string;
  name: string;
  date: string;
  products: string;
  offer: string;
  strategy: string;
  approximate?: boolean;
};
export type Campaign = {
  occasion: Occasion;
  productIds: string[];
  goal: string;
  production: string;
  promotion: string;
  done: number[];
  advice?: CampaignAdvice;
};
export type CampaignAdvice = { products: string; offer: string; strategy: string };
export type CalendarProvider = (request: {
  occasion: Occasion;
  products: Record<string, string>[];
  segment: string;
}) => Promise<CampaignAdvice>;
export const calendarInstructions =
  "Sugira campanhas artesanais adequadas à ocasião e ao segmento, usando somente dados reais do catálogo. Não invente preços, estoque, descontos ou prazos.";
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export function shift(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}
export function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
}
export function easter(y: number) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return iso(new Date(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)));
}
function weekday(y: number, m: number, w: number, n: number) {
  const d = new Date(Date.UTC(y, m - 1, 1));
  return iso(new Date(Date.UTC(y, m - 1, 1 + ((w - d.getUTCDay() + 7) % 7) + 7 * (n - 1))));
}
export function occasions(y: number): Occasion[] {
  const fixed = (m: number, d: number) => iso(new Date(Date.UTC(y, m - 1, d)));
  const rows: [string, string, string, string, string, boolean?][] = [
    ["ano-novo", "Ano Novo", fixed(1, 1), "Agendas, planners e calendários", "Kit de organização"],
    ["aulas", "Volta às aulas", fixed(2, 1), "Etiquetas, cadernos e estojos", "Kit escolar", true],
    ["carnaval", "Carnaval", shift(easter(y), -47), "Lembrancinhas e acessórios", "Kit temático"],
    ["mulher", "Dia da Mulher", fixed(3, 8), "Bloquinhos, cartões e caixas", "Kit presenteável"],
    [
      "consumidor",
      "Dia do Consumidor",
      fixed(3, 15),
      "Produtos de pronta entrega",
      "Oferta de estoque",
    ],
    ["pascoa", "Páscoa", easter(y), "Caixas de chocolate e cartões", "Combo presenteável"],
    [
      "maes",
      "Dia das Mães",
      weekday(y, 5, 0, 2),
      "Álbuns, agendas e caixas afetivas",
      "Kit personalizado",
    ],
    [
      "namorados",
      "Dia dos Namorados",
      fixed(6, 12),
      "Álbuns, cartões e caixas românticas",
      "Combo para casal",
    ],
    [
      "juninas",
      "Festas Juninas",
      fixed(6, 24),
      "Caixinhas e lembrancinhas temáticas",
      "Kit para festas",
      true,
    ],
    ["avos", "Dia dos Avós", fixed(7, 26), "Álbuns e cartões afetivos", "Kit de memórias"],
    [
      "pais",
      "Dia dos Pais",
      weekday(y, 8, 0, 2),
      "Agendas masculinas e caixas",
      "Kit presenteável",
    ],
    [
      "cliente",
      "Dia do Cliente",
      fixed(9, 15),
      "Bloquinhos e produtos de estoque",
      "Brinde com compra",
    ],
    [
      "criancas",
      "Dia das Crianças",
      fixed(10, 12),
      "Livros interativos e kits infantis",
      "Combo infantil",
    ],
    [
      "professores",
      "Dia dos Professores",
      fixed(10, 15),
      "Planners, calendários e blocos",
      "Kit professora",
    ],
    [
      "black",
      "Black Friday",
      shift(weekday(y, 11, 4, 4), 1),
      "Produtos disponíveis e coleções",
      "Desconto com margem verificada",
    ],
    ["natal", "Natal", fixed(12, 25), "Caixas, cartões e lembranças", "Kit natalino"],
  ];
  return rows
    .map(([id, name, date, products, offer, approximate]) => ({
      id,
      name,
      date,
      products,
      offer,
      approximate,
      strategy:
        "Prepare amostras de " +
        products.toLowerCase() +
        ". Divulgue fotos reais, confirme capacidade e prazo de entrega, e simule o lucro antes de anunciar " +
        offer.toLowerCase() +
        ".",
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
export const tasks = [
  "Selecionar produtos e conferir custos",
  "Preparar amostras e materiais",
  "Definir oferta e prazo de encomendas",
  "Fotografar produtos e preparar imagens",
  "Publicar divulgação e acompanhar interessadas",
  "Confirmar pedidos e organizar entregas",
];
export function newCampaign(occasion: Occasion): Campaign {
  return {
    occasion,
    productIds: [],
    goal: "",
    production: shift(occasion.date, -30),
    promotion: shift(occasion.date, -21),
    done: [],
  };
}
export function validCampaign(c: Campaign) {
  return (
    (!c.goal || (Number.isFinite(Number(c.goal)) && Number(c.goal) > 0)) &&
    !!c.production &&
    !!c.promotion &&
    c.production <= c.occasion.date &&
    c.promotion <= c.occasion.date
  );
}

const adviceSchema = z
  .object({
    products: z.string().trim().min(1).max(4000),
    offer: z.string().trim().min(1).max(4000),
    strategy: z.string().trim().min(1).max(8000),
  })
  .strict();

export async function generateCalendarAI(
  campaign: Campaign,
  catalog: Record<string, string>[],
  segment: string,
  today: string,
  send: (data: AIRequest) => Promise<AIResponse>,
  requestId: () => string = () => crypto.randomUUID(),
): Promise<CampaignAdvice> {
  if (!validCampaign(campaign)) throw Error("Confira a meta e os prazos da campanha.");
  const products = catalog
    .filter((p) => campaign.productIds.includes(p.id))
    .map(({ id, name, category, description, price, stock, status, deadline }) => ({
      id,
      name,
      category,
      description,
      price,
      stock,
      status,
      deadline,
    }));
  if (products.length > 20) throw Error("Selecione até 20 produtos.");
  const brief = JSON.stringify({
    occasion: campaign.occasion,
    today,
    segment,
    products,
    goal: campaign.goal,
    production: campaign.production,
    promotion: campaign.promotion,
    instructions: calendarInstructions,
    format:
      "Retorne apenas JSON com products, offer e strategy (textos). Planeje preparação, divulgação e acompanhamento com datas reais. Se a ocasião passou, indique planejamento futuro sem sugerir datas retroativas. Diferencie ideias de produtos do estoque confirmado. Valide descontos em Criar Ofertas.",
  });
  if (brief.length > 12000) throw Error("Reduza as informações da campanha.");
  const response = await send({
    operation: "calendar",
    requestId: requestId(),
    productIds: [...new Set(products.map((p) => p.id))],
    brief,
  });
  if (response.status !== "ok") throw Error(response.message);
  if (response.result.kind !== "text") throw Error("Sugestão de campanha inválida.");
  try {
    return adviceSchema.parse(JSON.parse(response.result.text));
  } catch {
    throw Error("A IA não retornou uma campanha válida.");
  }
}
