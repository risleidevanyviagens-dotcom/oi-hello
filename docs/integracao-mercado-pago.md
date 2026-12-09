# Integração Mercado Pago — plano de implementação (Criarte Vendas)

**Documento preparado em 09/12/2026. NADA AQUI FOI IMPLEMENTADO — é só o plano. Nenhuma conta foi criada, nenhuma credencial foi pedida, nenhuma cobrança foi ligada, nenhum pagamento real aconteceu.**

## Decidido até agora

- Pagamento pelo **Mercado Pago** (decisão da Risleide, 09/12/2026).
- Plano básico de **R$19,90 por mês, sem limite de tempo**, para todo mundo que entrar agora.
- Plano premium virá depois, mais completo, com outro valor a decidir, **no mesmo aplicativo** (sem duplicar o app). Quem quiser migra para o premium; quem não quiser continua no básico de R$19,90.
- Produto do Mercado Pago para a mensalidade: **Mercado Pago Assinaturas (PreApproval)** — cobrança recorrente automática no cartão; a cliente autoriza uma vez e o Mercado Pago cobra todo mês sozinho. Pix e boleto só servem para pagamento único, não para mensalidade automática.

## 1. O que já existe hoje (conferido no código, HEAD `4a4393b`)

O aplicativo já tem a estrutura de pagamento pronta, mas desligada. Nada cobra hoje.

- **Contrato comercial** (`src/lib/commercial-contract.ts`): regras dos planos (id, nome, preço mensal/anual em centavos, benefícios, ativo — plano ativo precisa ter preço), cupons e a função `hasCommercialAccess` (plano ativo + período válido = acesso). Preço do básico (R$19,90 = 1990 centavos) ainda não está cadastrado em lugar nenhum — os preços ficam no banco, não no código.
- **Adaptador neutro de pagamento** (`src/lib/payments.server.ts`): interface `PaymentProvider` (criar checkout, cancelar assinatura, reembolsar, conferir webhook), interface `PaymentLedger` (aplicar evento conferido, com controle de duplicata), validação dos eventos (`paymentEventSchema`: `payment.confirmed`, `payment.failed`, `subscription.cancelled`, `refund.confirmed`, `chargeback.confirmed`) e a função `processPaymentWebhook` (sem provedor ou sem livro-caixa devolve 503; assinatura inválida devolve 401; evento inválido devolve 400). A função `configuredPaymentProvider()` devolve `null` — **nenhum provedor ligado**.
- **Adaptador antigo** (`src/lib/commercial-payments.server.ts`): outra versão mais simples do mesmo adaptador, também com `configuredPaymentProvider()` devolvendo `null` e o aviso "No provider is authorized. Never accept an unsigned event or initiate a charge." **Existem dois arquivos de adaptador** — antes de implementar, decidir qual é o canônico (`payments.server.ts`, usado por `processPaymentWebhook` e pelos testes de pagamento) e não criar um terceiro.
- **Cálculos financeiros** (`src/lib/payment-finance.ts`): desconto de cupom e resumo de pagamentos (bruto, reembolsos, estornos, líquido) — só aceita registros já conferidos do livro-caixa, nunca avisos crus do webhook.
- **Planos de IA** (`src/lib/subscriptions.ts`): regras dos planos de IA (limites de texto/imagem, teste grátis em dias) e comandos de admin (salvar plano/cupom, liberar/suspender/cancelar acesso). **Atenção:** `ai_plans`/`user_ai_plans` são cotas de IA, não são a assinatura comercial — não usar como prova de pagamento (ver `docs/ai-admin-database-pending.md`).
- **Minha Conta** (`src/components/account.tsx` + `src/lib/account-subscription.ts`): lê a assinatura em `commercial_subscriptions` (status, plano, fim do período, cancelamento no fim do período) e mostra na tela. Sem assinatura, mostra que a integração financeira ainda não está disponível e que não dá para contratar ou gerenciar plano por ali. **Só leitura — não há botão de assinar nem de cancelar.**
- **Admin** (`src/lib/subscription-admin-api.ts`): `manageSubscription` hoje devolve `unavailable` com a mensagem "Gerenciamento de assinaturas aguarda integração do banco de dados." — sem persistência.
- **Banco** (confirmado em 07/12/2026): as tabelas comerciais existem e estão **vazias** — `commercial_plans`, `commercial_plan_prices`, `commercial_subscriptions`, `commercial_subscription_events`, `commercial_coupons`, `commercial_coupon_eligibility`, `commercial_coupon_redemptions`, `commercial_payments`, `commercial_payment_webhook_events`. Zero planos, preços, assinaturas, cupons ou pagamentos.
- **Testes** (`src/test/payments.test.ts`, `src/test/subscriptions.test.ts`, `src/test/commercial-contract.test.ts`): cobrem a validação de eventos, a recusa de webhook sem autenticação e as regras de plano/cupom — com provedor e livro-caixa simulados. Não testam o Mercado Pago de verdade.

## 2. O que falta (lista)

- [ ] Decidir o que falta: nome do plano básico, o que o básico libera, quantos créditos de IA por mês, teste grátis (sim/não, quantos dias), cancelamento e reembolso, cupom de lançamento. (Preço do premium e o que ele libera ficam para depois.)
- [ ] Cadastrar o plano básico e o preço de R$19,90/mês no banco (`commercial_plans` + `commercial_plan_prices`, mensal, BRL, 1990 centavos, ativo).
- [ ] Implementar o adaptador Mercado Pago (ver passo 3) — sem credencial não dá para fazer.
- [ ] Implementar o livro-caixa (`PaymentLedger.applyVerifiedEvent`) com gravação nas tabelas comerciais e controle de duplicata.
- [ ] Criar a rota de webhook que recebe o aviso do Mercado Pago e chama `processPaymentWebhook` com o corpo cru.
- [ ] Criar o fluxo de assinatura na tela Minha Conta (escolher plano → ir para o Mercado Pago autorizar → voltar).
- [ ] Ligar a liberação/bloqueio do plano no servidor (usar `hasCommercialAccess`; nunca só na tela).
- [ ] Ligar o gerenciamento de planos no admin (hoje devolve `unavailable`).
- [ ] Testar tudo com credenciais de teste do Mercado Pago (assinatura, renovação, cancelamento, reembolso, aviso duplicado, aviso falso) antes de ligar de verdade.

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
- `verifyWebhook(raw, headers)`: conferir o cabeçalho `x-signature` com o segredo do webhook (HMAC, conforme a documentação do Mercado Pago vigente na hora de implementar) **antes** de ler o corpo; depois buscar o recurso na API do Mercado Pago — **nunca confiar só no corpo do aviso**. Devolver o evento normalizado no formato de `paymentEventSchema`.
- Capacidades: `pix: false` e `recurringPix: false` para a assinatura (mensalidade automática é no cartão); `card: true`, `recurringCard: true`, `refunds: true`, `coupons: true` (cupom é validado no servidor, antes de criar a assinatura, com os limites de `commercial_coupons`).

### Passo 4 — Livro-caixa (`PaymentLedger.applyVerifiedEvent`)
Uma transação só no banco: registrar o aviso em `commercial_payment_webhook_events` pelo ID do evento do provedor (duplicata devolve `"duplicate"`); conferir o pedido e a assinatura confiáveis; conferir valor/moeda e a ordem dos eventos; gravar em `commercial_payments` e atualizar `commercial_subscriptions` (status, período, cancelamento) + `commercial_subscription_events` (histórico). Devolver `"applied"`, `"duplicate"` ou `"review"` (quando precisar de olho humano — nunca estender acesso duas vezes nem mexer em acesso manual alheio).
- Mapeamento dos avisos do Mercado Pago: `subscription_preapproval` (criada/atualizada/cancelada) → status da assinatura; `subscription_authorized_payment` (aprovado) → `payment.confirmed` (com `periodStart`/`periodEnd`); pagamento recusado → `payment.failed`; reembolso → `refund.confirmed`; estorno (chargeback) → `chargeback.confirmed`.

### Passo 5 — Rota de webhook
Criar a rota no servidor que recebe o POST do Mercado Pago **com o corpo cru (bytes, sem converter para JSON antes)**, chama `processPaymentWebhook(corpoCru, headers, provider, ledger)` e devolve o status dela (200 aplicado/duplicado, 401 não autorizado, 400 inválido, 503 tentar de novo). Cadastrar essa URL como notificação na aplicação do Mercado Pago. Sem essa rota, o aplicativo nunca fica sabendo que pagou.

### Passo 6 — Fluxo de assinatura na tela
Em Minha Conta: botão "Assinar plano" (só quando não há assinatura ativa) → servidor cria o pedido com preço confiável do banco → `createCheckout` → cliente autoriza no Mercado Pago → volta para o aplicativo mostrando "aguardando confirmação". O plano só aparece como ativo depois que o webhook confirmar o pagamento. Cancelar: botão "Cancelar assinatura" → `cancelSubscription` → acesso mantido até o fim do período pago (se essa for a regra decidida no passo 0).

### Passo 7 — Liberação do acesso no servidor
Usar `hasCommercialAccess(status, endsAt, now)` nas funções do servidor que liberam as ferramentas — nunca só escondendo botão na tela. Separar acesso comercial de cota de IA: a assinatura comercial libera o aplicativo; a cota de IA é outra coisa (`ai_plans`/`user_ai_plans` + créditos individuais).

### Passo 8 — Testes antes de ligar de verdade
Com credenciais de teste e o simulador de notificações do Mercado Pago: assinar, pagar a primeira mensalidade, renovar, cancelar, reembolsar, mandar o mesmo aviso duas vezes, mandar aviso falso (assinatura errada) e conferir que nada duplica e nada libera sem pagar. Só depois trocar para produção. Testes automatizados com provedor e livro-caixa simulados já existem (`src/test/payments.test.ts`) — manter e ampliar, sem tocar nos testes para fingir que passou.

## 4. O que vai precisar da Risleide (no futuro — NÃO agora, não mandar nada por aqui)

1. **Conta no Mercado Pago** — a conta que vai receber o dinheiro das assinaturas.
2. **Criar uma aplicação em "Suas integrações"** no painel de desenvolvedores do Mercado Pago — é lá que saem as chaves.
3. **Guardar as chaves no lugar seguro (Secrets)**, pelo caminho seguro, uma de cada vez, quando for pedido: Access Token (só no servidor), chave pública e segredo do webhook. **Nunca mandar senha, chave ou código por mensagem, e nunca colocar no GitHub.**
4. **Confirmar o nome do plano e o que ele libera** antes de ligar, porque a assinatura é criada com esses dados.
5. **Testar junto** uma assinatura de teste (sem cobrança real) antes de ligar para valer.

## 5. O que nunca fazer

- Nunca colocar Access Token, segredo do webhook ou qualquer chave no repositório, no navegador ou no chat.
- Nunca liberar plano porque a cliente disse que pagou ou porque a tela de volta do pagamento apareceu — só vale o aviso conferido do Mercado Pago.
- Nunca guardar pagamento ou assinatura no `localStorage` do navegador — só no banco, pelo servidor.
- Nunca ligar a cobrança de verdade sem testar renovação, cancelamento, reembolso e aviso duplicado com credenciais de teste.
- Nunca usar `ai_plans`/`user_ai_plans` como prova de pagamento — são cotas de IA, não assinatura comercial.

## Referências

- `docs/decisoes-comerciais-pendentes.md` — decisões tomadas e perguntas pendentes.
- `docs/proposta-planos-basico-premium.md` — proposta do básico x premium (nada valendo).
- `docs/ai-admin-database-pending.md`, seção "Commercial subscriptions and payments" — regras do banco comercial.
- Documentação pública do Mercado Pago Developers (Assinaturas / PreApproval, webhooks e `x-signature`), consultada em 09/12/2026 — confirmar na documentação vigente na hora de implementar.
