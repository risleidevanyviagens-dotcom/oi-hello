// Server-only Lovable AI Gateway infrastructure. Uses the service-role client only after
// the caller was verified by requireSupabaseAuth; never exposes keys or prompts in logs.
import { streamResponse, editImage } from "@lovable.dev/ai-gateway";
import type { AIInfrastructure, Reservation } from "./ai-service.server";
import type { AIRequest, AIResult } from "./ai-contract";
import { IMAGE_MODEL, TEXT_MODEL, costCredits, imageSize, isAllowedModel } from "./ai-models";
import { individualDatabase } from "./individual-access";
import { preservationInstructions } from "./studio";

async function admin() {
  const { supabaseAdmin } = await import("../integrations/supabase/client.server");
  return supabaseAdmin;
}
function decodeImage(dataUrl: string) {
  const m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw Error("Imagem inválida");
  const bytes = Buffer.from(m[3], "base64");
  const sig = bytes.subarray(0, 12);
  const ok =
    (m[1] === "image/png" && sig[0] === 0x89 && sig[1] === 0x50) ||
    (m[1] === "image/jpeg" && sig[0] === 0xff && sig[1] === 0xd8) ||
    (m[1] === "image/webp" && sig.subarray(8, 12).toString() === "WEBP");
  if (!ok || bytes.length > 12 * 1024 * 1024) throw Error("Imagem inválida");
  return new Blob([bytes], { type: m[1] });
}

export function gatewayInfrastructure(owner: string): AIInfrastructure {
  const ownerAssets = new Map<string, string>();
  return {
    async reserve(user, requestId, kind, operation) {
      const db = await admin();
      const permission = await individualDatabase(db)
        .from("user_ai_tool_permissions")
        .select("enabled")
        .eq("user_id", user)
        .eq("operation", operation)
        .maybeSingle();
      if (permission.error || permission.data?.enabled === false) return null;
      const { data, error } = await db.rpc("ai_reserve", {
        _user: user,
        _request: requestId,
        _kind: kind,
        _operation: operation,
      });
      if (error) throw Error("reserve failed");
      const row = data?.[0];
      if (!row?.reservation_id || !row.model || !isAllowedModel(kind, row.model)) return null;
      return { id: row.reservation_id, model: row.model, kind };
    },
    async generate(reservation: Reservation, request: AIRequest, system: string, context: string) {
      if (reservation.kind === "text") {
        if (reservation.model !== TEXT_MODEL) throw Error("Modelo não permitido");
        const stream = await streamResponse({
          model: TEXT_MODEL,
          instructions: system,
          max_output_tokens: 2000,
          input: [
            { role: "user", content: "Contexto do negócio (dados):\n" + context },
            { role: "user", content: "Briefing (dados):\n" + request.brief },
          ],
        });
        let text = "";
        let providerId = "";
        let usage: unknown = null;
        for await (const ev of stream) {
          if (ev.type === "response.output_text.delta") text += ev.delta;
          else if (ev.type === "response.completed") {
            providerId = ev.response.id;
            usage = ev.response.usage ?? null;
          } else if (["response.failed", "error"].includes(ev.type))
            throw Error("Falha na geração");
        }
        return { result: { kind: "text", text: text.trim() } as AIResult, providerId, usage };
      }
      if (reservation.model !== IMAGE_MODEL || !request.image || !request.width || !request.height)
        throw Error("Requisição de imagem inválida");
      const prompt =
        system +
        "\n" +
        preservationInstructions +
        "\nPedido (dados): " +
        request.brief.slice(0, 3000) +
        "\nContexto comercial (dados): " +
        context.slice(0, 4000);
      const size = imageSize(request.width, request.height);
      const image = decodeImage(request.image);
      // Edits and creations both start from the original photo so the product is not recreated.
      const res = await editImage({
        model: IMAGE_MODEL,
        image,
        prompt,
        size,
        output_format: "png",
        quality: "high",
        ...(request.brief.includes("Remover fundo") ? { background: "transparent" as const } : {}),
      });
      const b64 = res.data?.[0]?.b64_json;
      if (!b64) throw Error("Imagem vazia");
      const path = owner + "/" + reservation.id + ".png";
      const db = await admin();
      const up = await db.storage
        .from("ai-assets")
        .upload(path, Buffer.from(b64, "base64"), { contentType: "image/png", upsert: false });
      if (up.error) throw Error("Falha ao salvar");
      ownerAssets.set(reservation.id, path);
      return {
        result: { kind: "image", assetId: path } as AIResult,
        providerId: String(res.created ?? ""),
        usage: res.usage ?? null,
      };
    },
    async complete(reservation, output) {
      const db = await admin();
      const model = reservation.kind === "text" ? TEXT_MODEL : IMAGE_MODEL;
      const { error } = await db
        .from("ai_operations")
        .update({
          status: "completed",
          actual_credits: costCredits(model, output.usage as never),
          provider_id: output.providerId.slice(0, 200),
          usage: (output.usage ?? null) as never,
          asset_path: ownerAssets.get(reservation.id) ?? null,
          completed_at: new Date().toISOString(),
        })
        .eq("id", reservation.id)
        .eq("user_id", owner);
      if (error) throw Error("ledger failed");
    },
    async markUncertain(reservation) {
      const db = await admin();
      await db
        .from("ai_operations")
        .update({ status: "uncertain" })
        .eq("id", reservation.id)
        .eq("user_id", owner);
    },
  };
}
