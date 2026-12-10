# Integração Mercado Pago — plano de implementação (Criarte Vendas)

**Documento preparado em 09/12/2026. Atualizado em 10/12/2026 após as Levas 22, 23, 24 e 25/25b: pagamento implementado, admin comercial pronto, erro do botão de assinar corrigido e confirmação de pagamento resolvida sem segredo de webhook (busca na API). Falta o teste ao vivo com a Risleide, as credenciais de produção e a publicação. Nenhum pagamento real aconteceu.**

## Status da implementação (Levas 22–25b, 10/12/2026)

- **Decisões fechadas:** pagamento pelo Mercado Pago Assinaturas; básico R$19,90/mês, sem teste grátis, com as 9 ferramentas; premium adiado; créditos de IA adiados (decidir só com o custo real).
- **Plano básico cadastrado no banco** (`commercial_plans` id `basico` + preço 1990 centavos mensal, BRL, ativo) — verificado em 10/12/2026.
- **Credenciais de TESTE no Secrets do Lovable:** `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_PUBLIC_KEY` e `MERCADO_PAGO_NOTIFICATION_URL` (URL da prévia + `/api/webhooks/mercado-pago`, salva em 10/12/2026). Sem credenciais de produção. **Não existe `MERCADO_PAGO_WEBHOOK_SECRET` — e não há como obter um para esta aplicação** (ver "Webhook sem segredo", abaixo).
- **Implementado e publicado na `main`** (Leva 22, commits `f3a88f3`, `55553cc`, `4265b33`, `0ae0dc3`):
  - Adaptador Mercado Pago em `src/lib/payments.server.ts` (canônico, id `mercado-pago`): PreApproval, cancelamento, reembolso, verificação HMAC do `x-signature` antes de confiar no corpo. O adaptador antigo `src/lib/commercial-payments.server.ts` virou só um reexport depreciado do canônico — não existe mais um segundo adaptador.
  - Livro-caixa em `src/lib/commercial-ledger.server.ts`: dedupe por notificação + retomada, período só anda para frente, divergência de valor ou assinatura inexistente → `review` sem liberar acesso.
  - Rota de webhook `src/routes/api/webhooks/mercado-pago.ts`: corpo cru, POST → 200/400/401/503, GET → 405. Testada localmente (sem assinatura → 401; assinatura forjada → 401).
  - Fluxo de assinatura na Minha Conta (`src/lib/commercial-checkout.ts` + `src/components/account.tsx`): assinar, retomar pagamento pendente, aguardar confirmação, cancelar ao fim do período. Acesso comercial em `src/lib/commercial-access.server.ts` (separado da cota de IA).
- **Leva 23 (10/12/2026, commits `ced52a8`, `b77afc4`, `66ddd8e`):** gerenciamento de assinaturas pelo admin — API comercial (`src/lib/commercial-admin.server.ts`: listar, ver, cancelar, reembolsar), painel ligado na aba Assinaturas (`src/components/commercial-subscriptions.tsx`), SQL de endurecimento do livro-caixa só em `docs/commercial-ledger-hardening.sql` (NÃO aplicado — aplicar precisa de autorização separada).
- **Leva 24 (10/12/2026, commit `77dd736`):** corrigido o erro "Illegal invocation" do botão "Assinar plano básico" na prévia (o `fetch` do Mercado Pago precisava ser ligado ao `globalThis` no Cloudflare Workers). Teste de regressão incluído.
- **Leva 25/25b (10/12/2026, commits `a8e2465`, `068a9e1`, `26ea34f`, `0381215`):** confirmação de pagamento sem segredo de webhook (ver abaixo) + limite de taxa na rota + sincronização por demanda.
- **Limites conhecidos:** o livro-caixa não usa uma transação única no banco (o Supabase JS não abre transação no Worker) — a retomada é a aproximação segura; endurecer com índice único precisa de autorização separada para mudança no banco. O bloqueio das ferramentas atrás do acesso comercial é decisão de lançamento e **não** foi ligado (as ferramentas continuam abertas). Testes automatizados: 197/197 com provedor e livro-caixa simulados — **nenhuma chamada real à API do Mercado Pago foi feita deste ambiente**.
- **Falta:** teste ao vivo com a Risleide (assinatura de teste, sem cobrança real: assinar, pagar, cancelar, reembolsar, aviso duplicado, aviso falso); credenciais de produção (só depois dos testes); publicar o app no Lovable.

### Webhook sem segredo — resolvido por busca na API (Levas 25/25b)

- O painel do Mercado Pago **não tem seção Webhooks para a aplicação de Assinaturas** (confirmado pela Risleide em 10/12/2026: nem no menu, nem na lista de Recursos, nem em Configurações). O segredo do webhook só é gerado ao salvar uma configuração de webhook no painel — método que não existe para Assinaturas (nem para QR Code). Criar outra aplicação não resolve (o segredo é por aplicação).
- **Decisão aprovada:** sem segredo, o aviso vale só como gatilho não confiável. A verdade vem da busca do recurso na API do Mercado Pago com o Access Token — nunca do corpo do aviso. Com segredo (se um dia houver), o HMAC continua obrigatório e falha fechada.
- O que foi implementado:
  - `verifyWebhook` com dois modos (`PaymentProvider.webhookVerification`: `"hmac"` | `"api-lookup"`); sem segredo, pula o HMAC e busca o recurso (`normalize*`).
  - `createCheckout` envia a `notification_url` com `?source_news=webhooks` (só o formato Webhooks, sem o ruído do IPN legado).
  - Auditoria honesta: `applyVerifiedEvent` grava `signature_verified` conforme o modo — `true` só com HMAC real; `false` quando a verificação foi por busca na API.
  - Limite de taxa na rota (`src/lib/webhook-rate-limit.server.ts`): 20 avisos por minuto por IP (`cf-connecting-ip`, senão a primeira entrada de `x-forwarded-for`, senão `"unknown"`); acima do limite, 429 sem tocar no provedor nem no livro-caixa.
  - Sincronização por demanda: `MercadoPagoProvider.fetchSubscriptionEvent(externalId)` consulta a pré-aprovação (`GET /preapproval/{id}`) e, se autorizada, a fatura mais recente (`GET /authorized_payments/search?preapproval_id={id}&sort=date_created&criteria=desc` + releitura da fatura); server function `syncSubscription` (POST, autenticada, nunca lança exceção) aplica o evento no livro-caixa com `signatureVerified: false`; a Minha Conta chama o sync uma vez ao montar quando a assinatura está pendente e recarrega o dado. **Ressalva:** o comportamento do endpoint `/authorized_payments/search` precisa ser confirmado no teste ao vivo; se ele falhar, o sync devolve "unavailable" e a tela continua mostrando "Aguardando confirmação".

## Decidido até agora

- Pagamento pelo **Mercado Pago** (decisão da Risleide, 09/12/2026).
- Plano básico de **R$19,90 por mês, sem limite de tempo**, para todo mundo que entrar agora.
- Plano premium virá depois, mais completo, com outro valor a decidir, **no mesmo aplicativo** (sem duplicar o app). Quem quiser migra para o premium; quem não quiser continua no básico de R$19,90.
- Produto do Mercado Pago para a mensalidade: **Mercado Pago Assinaturas (PreApproval)** — cobrança recorrente automática no cartão; a cliente autoriza uma vez e o Mercado Pago cobra todo mês sozinho. Pix e boleto só servem para pagamento único, não para mensalidade automática.

## 1. O que já existe hoje (conferido no código, HEAD `4a4393b` — ver seção de status acima para o que mudou nas Levas 22–25b; os trechos abaixo são o retrato da época e podem estar desatualizados)

O aplicativo já tem a estrutura de pagamento pronta, mas desligada. Nada cobra hoje.

- **Contrato comercial** (`src/lib/commercial-contract.ts`): regras dos planos (id, nome, preço mensal/anual em centavos, benefícios, ativo — plano ativo precisa ter preço), cupons e a função `hasCommercialAccess` (plano ativo + período válido = acesso). Preço do básico (R$19,90 = 1990 centavos) ainda não está cadastrado em lugar nenhum — os preços ficam no banco, não no código.
- **Adaptador neutro de pagamento** (`src/lib/payments.server.ts`): interface `PaymentProvider` (criar checkout, cancelar assinatura, reembolsar, conferir webhook), interface `PaymentLedger` (aplicar evento conferido, com controle de duplicata), validação dos eventos (`paymentEventSchema`: `payment.confirmed`, `payment.failed`, `subscription.cancelled`, `refund.confirmed`, `chargeback.confirmed`) e a função `processPaymentWebhook` (sem provedor ou sem livro-caixa devolve 503; assinatura inválida devolve 401; evento inválido devolve 400). A função `configuredPaymentProvider()` devolve `null` — **nenhum provedor ligado**.
- **Adaptador antigo** (`src/lib/commercial-payments.server.ts`): outra versão mais simples do mesmo adaptador, também com `configuredPaymentProvider()` devolvendo `null` e o aviso "No provider is authorized. Never accept an unsigned event or initiate a charge." **Existem dois arquivos de adaptador** — antes de implementar, decidir qual é o canônico (`payments.server.ts`, usado por `processPaymentWebhook` e pelos testes de pagamento) e não criar um terceiro.
- **Cálculos financeiros** (`src/lib/payment-finance.ts`): desconto de cupom e resumo de pagamentos (bruto, reembolsos, estornos, líquido) — só aceita registros já conferidos do livro-caixa, nunca avisos crus do webhook.
- **Planos de IA** (`src/lib/subscriptions.ts`): regras dos planos de IA (limites de texto/imagem, teste grátis em dias) e comandos de admin (salvar plano/cupom, liberar/suspender/cancelar acesso). **Atenção:** `ai_plans`/`user_ai_plans` são cotas de IA, não são a assinatura comercial — não usar como prova de pagamento (ver `docs/ai-admin-database-pending.md`).
- **Minha Conta** (`src/components/account.tsx` + `src/lib/account-subscription.ts`): lê a assinatura em `commercial_subscriptions` (status, plano, fim do período, cancelamento no fim do período) e mostra na tela. Sem assinatura, mostra que a integração financeira ainda não está disponível e que não dá para contratar ou gerenciar plano por ali. **Só leitura — não há botão de assinar nem de cancelar.** _(Desatualizado: o fluxo de assinatura foi implementado na Leva 22 e a sincronização por demanda na Leva 25b — ver status acima.)_
- **Admin** (`src/lib/subscription-admin-api.ts`): `manageSubscription` hoje devolve `unavailable` com a mensagem "Gerenciamento de assinaturas aguarda integração do banco de dados." — sem persistência. _(Desatualizado: o gerenciamento comercial de assinaturas foi implementado na Leva 23 — ver status acima.)_
- **Banco** (confirmado em 07/12/2026): as tabelas comerciais existem e estão **vazias** — `commercial_plans`, `commercial_plan_prices`, `commercial_subscriptions`, `commercial_subscription_events`, `commercial_coupons`, `commercial_coupon_eligibility`, `commercial_coupon_redemptions`, `commercial_payments`, `commercial_payment_webhook_events`. Zero planos, preços, assinaturas, cupons ou pagamentos.
- **Testes** (`src/test/payments.test.ts`, `src/test/subscriptions.test.ts`, `src/test/commercial-contract.test.ts`): cobrem a validação de eventos, a recusa de webhook sem autenticação e as regras de plano/cupom — com provedor e livro-caixa simulados. Não testam o Mercado Pago de verdade.

## 2. O que falta (lista)

- [x] Decidir o que falta: nome do plano básico (`Básico`), o que o básico libera (9 ferramentas), teste grátis (não — sem teste grátis, primeira cobrança na assinatura), créditos de IA por mês (adiado até medir o custo real). Cancelamento e reembolso: cancelar ao fim do período, acesso pago preservado; reembolso registrado no livro-caixa sem mudar a assinatura (estorno/chargeback suspende). Cupom de lançamento: pendente. (Preço do premium e o que ele libera ficam para depois.)
- [x] Cadastrar o plano básico e o preço de R$19,90/mês no banco (`commercial_plans` + `commercial_plan_prices`, mensal, BRL, 1990 centavos, ativo) — feito em 10/12/2026.
- [x] Implementar o adaptador Mercado Pago (ver passo 3) — feito na Leva 22, commit `f3a88f3`.
- [x] Implementar o livro-caixa (`PaymentLedger.applyVerifiedEvent`) com gravação nas tabelas comerciais e controle de duplicata — feito na Leva 22, commit `55553cc`.
- [x] Criar a rota de webhook que recebe o aviso do Mercado Pago e chama `processPaymentWebhook` com o corpo cru — feito na Leva 22, commit `4265b33`. A URL de notificação NÃO vai no painel do Mercado Pago (para Assinaturas, o painel não aceita): ela está em `MERCADO_PAGO_NOTIFICATION_URL` (Secrets) e é enviada na criação da pré-aprovação, com `?source_news=webhooks` (Leva 25, commit `068a9e1`).
- [x] Criar o fluxo de assinatura na tela Minha Conta (escolher plano → ir para o Mercado Pago autorizar → voltar) — feito na Leva 22, commit `0ae0dc3`. Sincronização por demanda na Minha Conta (assinatura pendente) — feito na Leva 25b, commit `0381215`.
- [x] Ligar a liberação/bloqueio do plano no servidor (usar `hasCommercialAccess`; nunca só na tela) — helper `getCommercialAccess`/`requireCommercialAccess` criado; o bloqueio das ferramentas é decisão de lançamento e NÃO foi ligado.
- [x] Ligar o gerenciamento de assinaturas no admin — feito na Leva 23 (commits `ced52a8`, `b77afc4`): listar, ver, cancelar e reembolsar pela aba Assinaturas.
- [ ] Testar tudo com credenciais de teste do Mercado Pago (assinatura, renovação, cancelamento, reembolso, aviso duplicado, aviso falso) antes de ligar de verdade — teste ao vivo com a Risleide, pendente. Testes automatizados com provedor e livro-caixa simulados: 197/197.

## 3. Passo a passo da implementação

### Passo 0 — Fechar as decisões pendentes

Sem o nome do plano, o que ele libera e a regra de cancelamento/reembolso, a assinatura é criada com o valor errado. Ver `docs/decisoes-comerciais-pendentes.md` (perguntas 3, 5 e 6) e `docs/proposta-planos-basico-premium.md`. Não inventar esses valores.

### Passo 1 — Credenciais no lugar seguro (precisa da Risleide, no futuro — não agora)

Conta Mercado Pago dela; criar a aplicação em "Suas integrações" no painel de desenvolvedores; guardar em Secrets (Lovable): Access Token (só no servidor), Public Key e o segredo do webhook. **Nunca no repositório, nunca no navegador, nunca no chat.** Primeiro as credenciais de teste (`TEST-...`), só depois as de produção (`APP_USR-...`).

### Passo 2 — Cadastrar o plano básico no banco

Criar o plano em `commercial_plans` (id, nome, benefícios, ativo, ligado ao `ai_plan_id` da cota de IA, se houver) e o preço em `commercial_plan_prices` (plano, intervalo `monthly`, moeda BRL, `amount_cents = 1990`, versão, ativo). Guardar o histórico de preços: preço novo é nova versão, nunca editar o preço antigo por cima. Nada de preço fixo no código.

### Passo 3 — Adaptador Mercado Pago (implementar `PaymentProvider`)

Um só adaptador, no arquivo canônico (`src/lib/payments.server.ts`), com `id = "mercado-pago"`:

- `createCheckout(order, idempotencyKey)`: criar a pré-aprovação (PreApproval) no servidor com o Access Token — valor do plano, intervalo mensal, moeda BRL, referência do pedido — e devolver `{ externalId, url }`, onde `url` é o `init_point` do Mercado Pago (a cliente autoriza lá). A volta (`back_url`) **não prova pagamento**.
- `cancelSubscription(externalId, idempotencyKey)`: cancelar a pré-aprovação na API do Mercado Pago.
- `refund(externalPaymentId, amountCents, idempotencyKey)`: reembolsar pela API de Pagamentos do Mercado Pago.
- `verifyWebhook(raw, headers)`: conferir o cabeçalho `x-signature` com o segredo do webhook (HMAC, conforme a documentação do Mercado Pago vigente na hora de implementar) **antes** de ler o corpo; depois buscar o recurso na API do Mercado Pago — **nunca confiar só no corpo do aviso**. Devolver o evento normalizado no formato de `paymentEventSchema`. **Exceção (Leva 25):** para a aplicação de Assinaturas não há segredo de webhook no painel — sem segredo, o HMAC é pulado e o aviso vale só como gatilho; a verdade vem da busca do recurso na API (modo `"api-lookup"`), e o livro-caixa registra `signature_verified: false` nesse caso.
- Capacidades: `pix: false` e `recurringPix: false` para a assinatura (mensalidade automática é no cartão); `card: true`, `recurringCard: true`, `refunds: true`, `coupons: true` (cupom é validado no servidor, antes de criar a assinatura, com os limites de `commercial_coupons`).

### Passo 4 — Livro-caixa (`PaymentLedger.applyVerifiedEvent`)

Uma transação só no banco: registrar o aviso em `commercial_payment_webhook_events` pelo ID do evento do provedor (duplicata devolve `"duplicate"`); conferir o pedido e a assinatura confiáveis; conferir valor/moeda e a ordem dos eventos; gravar em `commercial_payments` e atualizar `commercial_subscriptions` (status, período, cancelamento) + `commercial_subscription_events` (histórico). Devolver `"applied"`, `"duplicate"` ou `"review"` (quando precisar de olho humano — nunca estender acesso duas vezes nem mexer em acesso manual alheio).

- Mapeamento dos avisos do Mercado Pago: `subscription_preapproval` (criada/atualizada/cancelada) → status da assinatura; `subscription_authorized_payment` (aprovado) → `payment.confirmed` (com `periodStart`/`periodEnd`); pagamento recusado → `payment.failed`; reembolso → `refund.confirmed`; estorno (chargeback) → `chargeback.confirmed`.

### Passo 5 — Rota de webhook

Criar a rota no servidor que recebe o POST do Mercado Pago **com o corpo cru (bytes, sem converter para JSON antes)**, chama `processPaymentWebhook(corpoCru, headers, provider, ledger)` e devolve o status dela (200 aplicado/duplicado, 401 não autorizado, 400 inválido, 429 limite de taxa, 503 tentar de novo). Para Assinaturas, a URL de notificação NÃO é cadastrada no painel: ela vai em `MERCADO_PAGO_NOTIFICATION_URL` (Secrets) e é enviada na criação da pré-aprovação, com `?source_news=webhooks`. Sem essa rota, o aplicativo nunca fica sabendo que pagou — e sem o webhook, a sincronização por demanda na Minha Conta é o caminho de reserva.

### Passo 6 — Fluxo de assinatura na tela

Em Minha Conta: botão "Assinar plano" (só quando não há assinatura ativa) → servidor cria o pedido com preço confiável do banco → `createCheckout` → cliente autoriza no Mercado Pago → volta para o aplicativo mostrando "aguardando confirmação". O plano só aparece como ativo depois que o webhook confirmar o pagamento. Cancelar: botão "Cancelar assinatura" → `cancelSubscription` → acesso mantido até o fim do período pago (se essa for a regra decidida no passo 0).

### Passo 7 — Liberação do acesso no servidor

Usar `hasCommercialAccess(status, endsAt, now)` nas funções do servidor que liberam as ferramentas — nunca só escondendo botão na tela. Separar acesso comercial de cota de IA: a assinatura comercial libera o aplicativo; a cota de IA é outra coisa (`ai_plans`/`user_ai_plans` + créditos individuais).

### Passo 8 — Testes antes de ligar de verdade

Com credenciais de teste e o simulador de notificações do Mercado Pago: assinar, pagar a primeira mensalidade, renovar, cancelar, reembolsar, mandar o mesmo aviso duas vezes, mandar aviso falso (assinatura errada) e conferir que nada duplica e nada libera sem pagar. Só depois trocar para produção. Testes automatizados com provedor e livro-caixa simulados já existem (`src/test/payments.test.ts`) — manter e ampliar, sem tocar nos testes para fingir que passou.

## 4. O que vai precisar da Risleide (no futuro — NÃO agora, não mandar nada por aqui)

1. **Conta no Mercado Pago** — a conta que vai receber o dinheiro das assinaturas. ✅ Feito (10/12/2026).
2. **Criar uma aplicação em "Suas integrações"** no painel de desenvolvedores do Mercado Pago — é lá que saem as chaves. ✅ Feito (10/12/2026, aplicação "Criarte Vendas", solução Assinaturas).
3. **Guardar as chaves no lugar seguro (Secrets)**, pelo caminho seguro, uma de cada vez, quando for pedido: Access Token (só no servidor), chave pública e segredo do webhook. **Nunca mandar senha, chave ou código por mensagem, e nunca colocar no GitHub.** ✅ Feito para as chaves de TESTE (10/12/2026). O segredo do webhook NÃO pode ser obtido para a aplicação de Assinaturas (o painel não tem a seção Webhooks) — resolvido por busca na API (Leva 25/25b, ver status acima). Falta, depois dos testes, as chaves de produção.
4. **Confirmar o nome do plano e o que ele libera** antes de ligar, porque a assinatura é criada com esses dados. ✅ Feito: Básico, 9 ferramentas, R$19,90/mês, sem teste grátis.
5. **Testar junto** uma assinatura de teste (sem cobrança real) antes de ligar para valer. ⏳ Pendente — próximo passo.

## 5. O que nunca fazer

- Nunca colocar Access Token, segredo do webhook ou qualquer chave no repositório, no navegador ou no chat.
- Nunca liberar plano porque a cliente disse que pagou ou porque a tela de volta do pagamento apareceu — só vale o recurso buscado na API do Mercado Pago (pelo aviso conferido ou pela sincronização por demanda), nunca o corpo do aviso nem o retorno do checkout.
- Nunca guardar pagamento ou assinatura no `localStorage` do navegador — só no banco, pelo servidor.
- Nunca ligar a cobrança de verdade sem testar renovação, cancelamento, reembolso e aviso duplicado com credenciais de teste.
- Nunca usar `ai_plans`/`user_ai_plans` como prova de pagamento — são cotas de IA, não assinatura comercial.

## Referências

- `docs/decisoes-comerciais-pendentes.md` — decisões tomadas e perguntas pendentes.
- `docs/proposta-planos-basico-premium.md` — proposta do básico x premium (nada valendo).
- `docs/ai-admin-database-pending.md`, seção "Commercial subscriptions and payments" — regras do banco comercial.
- Documentação pública do Mercado Pago Developers (Assinaturas / PreApproval, webhooks e `x-signature`), consultada em 09/12/2026 — confirmar na documentação vigente na hora de implementar.
