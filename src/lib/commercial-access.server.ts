import { hasCommercialAccess } from "./commercial-contract";
import type { SubscriptionStatus } from "./commercial-contract";

// Acesso comercial (pagamento) — separado da cota de IA (`ai_plans` nunca é
// prova de pagamento). A liberação acontece quando o livro-caixa ativa a
// assinatura após o webhook confirmar o pagamento; aqui só se lê esse estado.
//
// O bloqueio das ferramentas atrás deste acesso é uma decisão de lançamento e
// NÃO está ligado aqui: enquanto não houver decisão, as ferramentas continuam
// abertas e este helper só informa o estado (usado na Minha Conta).

export type CommercialAccess = {
  hasAccess: boolean;
  status: SubscriptionStatus | null;
  periodEnd: string | null;
  plan: string | null;
};

export async function getCommercialAccess(userId: string): Promise<CommercialAccess> {
  const { supabaseAdmin } = await import("../integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("commercial_subscriptions")
    .select("status,period_end,commercial_plans(name)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw Error("Não foi possível consultar o acesso.");
  const status = (data?.status ?? null) as SubscriptionStatus | null;
  const periodEnd = data?.period_end ?? null;
  return {
    hasAccess:
      status !== null && periodEnd !== null && hasCommercialAccess(status, periodEnd, Date.now()),
    status,
    periodEnd,
    plan: data?.commercial_plans?.name ?? null,
  };
}

export async function requireCommercialAccess(userId: string): Promise<CommercialAccess> {
  const access = await getCommercialAccess(userId);
  if (!access.hasAccess) throw Error("Assinatura ativa necessária para continuar.");
  return access;
}
