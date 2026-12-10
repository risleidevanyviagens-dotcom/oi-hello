// Limite de taxa em memória para a rota do webhook do Mercado Pago.
// Protege contra rajadas de avisos (retentativas do provedor, robôs, id
// forjado em massa): cada aviso negado aqui não toca no provedor nem no
// livro-caixa, então nada é liberado e nenhuma chamada extra à API do
// Mercado Pago acontece. A instância vive no nível do módulo (um por
// isolado do Worker); o limite é por IP e por janela deslizante.

export function createWebhookRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return {
    // Devolve true quando o pedido está dentro do limite (e registra a
    // ocorrência), false quando o limite já foi atingido na janela.
    check(key: string, now: number): boolean {
      const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

// IP do cliente a partir dos cabeçalhos: `cf-connecting-ip` primeiro (o
// Cloudflare já resolve o IP real), depois a primeira entrada de
// `x-forwarded-for`; sem nenhum dos dois, "unknown".
export function clientIpFromHeaders(headers: Headers): string {
  const connectingIp = headers.get("cf-connecting-ip")?.trim();
  if (connectingIp) return connectingIp;
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwardedFor) return forwardedFor;
  return "unknown";
}
