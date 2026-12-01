import { z } from "zod";
export const operations = {
  offers: "text",
  messages: "text",
  "sales-today": "text",
  calendar: "text",
  "image-edit": "imageEdit",
  "image-banner": "imageCreate",
  "image-social": "imageCreate",
} as const;
export type Operation = keyof typeof operations;
export type ModelKind = (typeof operations)[Operation];
export const requestSchema = z
  .object({
    operation: z.enum([
      "offers",
      "messages",
      "sales-today",
      "calendar",
      "image-edit",
      "image-banner",
      "image-social",
    ]),
    requestId: z.string().uuid(),
    productIds: z.array(z.string().min(1).max(128)).max(20).default([]),
    brief: z.string().trim().min(1).max(12000),
    image: z
      .string()
      .max(17 * 1024 * 1024)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
      .optional(),
    width: z.number().int().min(256).max(2048).optional(),
    height: z.number().int().min(256).max(2048).optional(),
  })
  .strict()
  .superRefine((r, c) => {
    const kind = operations[r.operation];
    if (kind === "text" && (r.image || r.width || r.height))
      c.addIssue({ code: "custom", message: "Texto não aceita imagem ou dimensões." });
    if (
      (kind === "imageEdit" || r.operation === "image-banner" || r.operation === "image-social") &&
      !r.image
    )
      c.addIssue({ code: "custom", message: "Envie a foto original." });
    if (r.image && (r.image.length - r.image.indexOf(",") - 1) % 4 !== 0)
      c.addIssue({ code: "custom", message: "Imagem base64 inválida." });
    if (kind !== "text" && (!r.width || !r.height))
      c.addIssue({ code: "custom", message: "Informe as dimensões." });
  });
export type AIRequest = z.infer<typeof requestSchema>;
export type AIResult = { kind: "text"; text: string } | { kind: "image"; assetId: string };
export type AIResponse =
  { status: "unavailable" | "denied"; message: string } | { status: "ok"; result: AIResult };
export const instructions: Record<Operation, string> = {
  offers:
    "Crie ofertas persuasivas e campanhas com copywriting. Preserve preços, margem, estoque e condições calculadas; não invente descontos.",
  messages:
    "Crie legendas, mensagens de WhatsApp, atendimento e recuperação de clientes. Respeite preferências de contato, fatos e tom.",
  "sales-today":
    "Proponha ações executáveis para a meta de faturamento, usando preços e disponibilidade reais. Diferencie projeção de resultado garantido.",
  calendar:
    "Planeje campanhas para datas informadas, com preparação, divulgação e acompanhamento. Não invente datas ou condições.",
  "image-edit":
    "Preserve produto, formato, ângulo, cores, textos e estampas. Para fundo e cenário, preserve pixels do produto por máscara; altere apenas exterior.",
  "image-banner":
    "Crie cenário e composição de banner sem recriar produto. Texto e preço devem ser compostos separadamente com dados reais.",
  "image-social":
    "Crie composição para redes sociais preservando a fotografia e características originais do produto.",
};
