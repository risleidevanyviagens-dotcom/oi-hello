// Lógica do checkout comercial (sem depender do banco aqui, para poder testar).
// A persistência fica nas server functions de `commercial-checkout.ts`.

// Referência do pedido enviada ao Mercado Pago (`external_reference`): no
// máximo 64 caracteres, só letras, números, hífen e sublinhado.
export function buildCheckoutReference(userId: string, now = Date.now()): string {
  const hex = userId
    .replace(/[^a-f0-9]/gi, "")
    .slice(0, 8)
    .toLowerCase();
  return `cv-${hex}-${now.toString(36)}`;
}

export type ExistingSubscription = {
  id: string;
  status: string;
  period_end: string | null;
  provider_subscription_id: string | null;
  cancel_at_period_end: boolean;
};

export type ResumeDecision =
  | { action: "blocked" }
  | { action: "resume"; checkoutUrl: string }
  | { action: "waiting" }
  | { action: "create" };

export type SyncDecision =
  | { action: "sync" }
  | { action: "no-subscription" }
  | { action: "already-active" }
  | { action: "no-provider-subscription" };

// Decide se vale buscar o estado da assinatura no provedor:
// - sem assinatura registrada: nada a sincronizar;
// - ativa: já está liberada, não precisa buscar;
// - sem pré-aprovação no provedor: não há o que consultar;
// - qualquer outro estado com pré-aprovação: buscar.
export function decideSyncSubscription(existing: ExistingSubscription | null): SyncDecision {
  if (!existing) return { action: "no-subscription" };
  if (existing.status === "active") return { action: "already-active" };
  if (!existing.provider_subscription_id) return { action: "no-provider-subscription" };
  return { action: "sync" };
}

// Decide o que fazer com uma assinatura já registrada, antes de criar outra
// pré-aprovação no Mercado Pago:
// - ativa com período no futuro: não cria outra ("blocked");
// - pendente com pré-aprovação ainda válida: volta para o mesmo pagamento
//   ("resume");
// - pendente cuja pré-aprovação já foi autorizada: só aguardar a confirmação
//   do pagamento ("waiting") — criar outra cobraria duas vezes;
// - qualquer outro estado: criar uma nova ("create").
export async function decideExistingSubscription(
  existing: ExistingSubscription | null,
  now: number,
  getCheckoutUrl: (externalId: string) => Promise<string | null>,
): Promise<ResumeDecision> {
  if (!existing) return { action: "create" };
  if (
    existing.status === "active" &&
    existing.period_end !== null &&
    Date.parse(existing.period_end) > now
  ) {
    return { action: "blocked" };
  }
  if (existing.status === "pending" && existing.provider_subscription_id) {
    const url = await getCheckoutUrl(existing.provider_subscription_id);
    if (url) return { action: "resume", checkoutUrl: url };
    return { action: "waiting" };
  }
  return { action: "create" };
}
