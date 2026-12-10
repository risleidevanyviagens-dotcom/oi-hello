-- Endurecimento do livro-caixa comercial (Leva 23 — ARQUIVO, NÃO APLICAR)
-- Aplicar precisa de autorização separada da Risleide e de uma janela com o
-- banco. Antes de aplicar, conferir no banco se as tabelas e colunas existem
-- com esses nomes (ver src/lib/commercial-ledger.server.ts).
-- Efeito: o banco passa a recusar (erro 23505) duas linhas com o mesmo
-- (provider, provider_event_id) ou (provider, provider_payment_id), o que
-- torna o dedupe do livro-caixa garantido pelo banco, e não só pelo código.
-- Se a criação falhar por linhas duplicadas já existentes, limpar as
-- duplicatas com revisão manual antes de tentar de novo (não apagar nada
-- sem conferir). Valores NULL em provider_payment_id não bloqueiam o índice
-- (o Postgres trata NULLs como distintos num índice único).

create unique index if not exists
  commercial_payment_webhook_events_provider_event_uniq
  on public.commercial_payment_webhook_events (provider, provider_event_id);

create unique index if not exists
  commercial_payments_provider_payment_uniq
  on public.commercial_payments (provider, provider_payment_id);
