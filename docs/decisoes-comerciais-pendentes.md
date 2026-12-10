# Decisões comerciais pendentes — Criarte Vendas

**Rascunho preparado em 09/12/2026 e atualizado em 10/12/2026. Decidido até agora: pagamento pelo Mercado Pago; plano básico de R$19,90 por mês, sem limite de tempo, para todo mundo que entrar agora; plano premium virá depois, mais completo, com valor a decidir, no mesmo aplicativo (não duplicando o app); sem teste grátis no básico; preço do premium e créditos de IA adiados. O resto continua pendente — é só a lista de perguntas para a Risleide escolher depois. Nenhuma cobrança foi ligada.**

## Decisão tomada em 09/12/2026

- **Pagamento vai ser pelo Mercado Pago.** Decisão da Risleide, em 09/12/2026.
- **Preço de lançamento: mensalidade de R$19,90 por mês no plano básico.** Decisão da Risleide, em 09/12/2026: um plano básico, baratinho, para quem está começando.
- **CORREÇÃO em 09/12/2026: NÃO há mais trava de 6 meses no R$19,90.** O plano básico é R$19,90 por mês para todo mundo que entrar agora, sem limite de tempo — quem entrar agora continua nos R$19,90. A trava de 6 meses (com aumento para o preço vigente depois) foi descartada pela Risleide no mesmo dia.
- **Plano premium virá depois, no mesmo aplicativo.** Decisão da Risleide, em 09/12/2026: depois ela vai criar um plano premium, mais completo, com outro valor ainda a decidir — no MESMO aplicativo, sem duplicar o app. Quem quiser migra para o premium; quem não quiser continua no básico de R$19,90.
- Nenhuma conta foi criada, nenhuma credencial foi pedida e nenhuma cobrança foi ligada. A integração ainda NÃO foi implementada — este documento só registra as escolhas e o caminho.

## Decisão tomada em 10/12/2026

- **Sem teste grátis no plano básico.** Decisão da Risleide, em 10/12/2026: sem período grátis; a primeira cobrança acontece na assinatura.
- **Preço do premium adiado.** Em 10/12/2026 a Risleide questionou decidir o preço de algo que ainda não existe — correto adiar até o premium existir de fato (fundos complexos ainda não prontos, IA desligada).
- **Créditos de IA do básico sem definição por enquanto.** Em 10/12/2026 a Risleide apontou que não dá para decidir sem saber o custo real da IA — correto adiar para quando a IA for ligada, medindo primeiro o custo real por texto/imagem.
- **Básico libera as 9 ferramentas.** Apresentado em 10/12/2026 (básico de R$19,90 com as 9 ferramentas), sem objeção da Risleide.

## O que já existe hoje

- O aplicativo prevê assinatura mensal, com planos e limites configuráveis (dossiê §1 e §8).
- As tabelas comerciais já existem no banco, mas estão vazias: nenhum plano, preço, assinatura ou cupom cadastrado (confirmado em 07/12/2026).
- O código já tem a estrutura de pagamento pronta para ligar a um provedor, mas o provedor está desativado — não há cobrança real hoje. O provedor agora escolhido é o Mercado Pago; a ligação ainda precisa ser feita.
- A parte de inteligência artificial está desligada e com orçamento zero. Isso é separado: decidir os preços não liga a IA sozinha.

## O que falta a Risleide decidir

### 1. Quantos planos vai ter? — DECIDIDO em 09/12/2026: básico agora, premium depois
- Por enquanto, um só plano: o básico, mensalidade de R$19,90 por mês.
- Depois, um segundo plano: o premium, mais completo, com valor a decidir — no mesmo aplicativo, sem duplicar o app. Migração opcional: quem quiser vai para o premium; quem não quiser continua no básico de R$19,90.
- Nome do plano básico: ainda não foi escolhido — PENDENTE.
- Nome do plano premium: ainda não foi escolhido — PENDENTE.

### 2. Qual o preço de cada plano? — DECIDIDO em 09/12/2026: básico R$19,90/mês, sem limite de tempo
- Valor mensal do básico: R$19,90, sem limite de tempo para quem entrar agora.
- Preço do premium: não foi decidido — PENDENTE.
- Preço anual com desconto: não foi decidido — por enquanto, só mensal. — PENDENTE.

### 3. O que cada plano libera? — BÁSICO DECIDIDO em 10/12/2026; premium PENDENTE
- O que o plano básico (R$19,90/mês) libera? As 9 ferramentas (apresentado em 10/12/2026, sem objeção).
- O que o plano premium libera a mais? (Funções extras e mais créditos de IA, por exemplo.) — PENDENTE, para quando o premium existir.
- Quantos créditos de texto e de imagem por mês em cada plano? Sem definição — adiado para quando a IA for ligada, medindo o custo real primeiro (decidido em 10/12/2026). Hoje o custo estimado é 0,5 crédito por texto e 2,0 por imagem, mas não é custo real.

### 4. Por onde vai cobrar? — DECIDIDO em 09/12/2026: Mercado Pago
- O caminho de integração está descrito abaixo, em "Pagamento: Mercado Pago — o caminho".
- A conta no Mercado Pago e a ligação com o aplicativo ainda precisam ser feitas — ver "O que ainda vai precisar da Risleide".

### 5. Vai ter período de teste grátis? — DECIDIDO em 10/12/2026: não
- Não — sem teste grátis no básico. A primeira cobrança acontece na assinatura.

### 6. Cancelamento e reembolso — PENDENTE
- Quando a cliente cancela, ela usa até o fim do período já pago ou perde na hora?
- Tem reembolso? Em quais casos?

### 7. Cupom de desconto — PENDENTE
- Vai ter cupom no lançamento? Qual desconto e para quem?

### 8. Quando começar a cobrar? — PENDENTE
- Só depois de publicar o aplicativo e testar tudo com calma, ou antes?

## Pagamento: Mercado Pago — o caminho

Em linguagem simples, como vai funcionar quando estiver ligado:

- **Assinatura mensal pelo Mercado Pago Assinaturas.** É o produto certo para este aplicativo, porque a cobrança é todo mês, automática: a cliente autoriza uma vez e o Mercado Pago cobra sozinho a cada mês, sem ela precisar pagar de novo.
- **Pix e boleto não servem para a mensalidade automática.** Eles funcionam para um pagamento único (por exemplo, uma compra avulsa), mas a cobrança mensal automática é no cartão, pela assinatura. Se um dia ela quiser cobrar mensalidade por Pix, teria que ser a cliente pagando todo mês, à mão — não é automático.
- **Como a cliente vai pagar:** ela escolhe o plano no aplicativo, é levada para autorizar a assinatura no Mercado Pago e volta para o aplicativo. O plano só é liberado depois que o Mercado Pago confirma o pagamento.
- **Como o aplicativo fica sabendo que pagou:** o Mercado Pago avisa o aplicativo por um recado automático chamado "webhook", toda vez que um pagamento acontece, renova ou é cancelado. O aplicativo só libera ou mantém o plano depois de conferir esse aviso — e confere a assinatura do aviso, para ninguém fingir que pagou. Nunca vale só a cliente dizer que pagou, nem a tela de "voltei do pagamento".
- **Onde fica registrado:** os planos, preços, assinaturas, pagamentos e avisos do Mercado Pago ficam nas tabelas comerciais que já existem no banco (`commercial_plans`, `commercial_plan_prices`, `commercial_subscriptions`, `commercial_payments` e `commercial_payment_webhook_events`). Nada de pagamento é registrado a partir do navegador da cliente — só a partir dos avisos confirmados do Mercado Pago, no servidor.
- **Antes de ligar de verdade:** primeiro tudo é testado com as credenciais de teste do Mercado Pago, sem cobrança real. Só depois de testar a assinatura, a renovação, o cancelamento e o aviso de pagamento é que liga para valer.
- **Taxa:** o Mercado Pago cobra uma taxa por pagamento recebido. O valor exato depende da forma de pagamento e da conta dela — é para conferir no painel do Mercado Pago na hora de ligar, e não está definido aqui.

## O que ainda vai precisar da Risleide (no futuro — NÃO agora, não mandar nada por aqui)

Quando chegar a hora de ligar o pagamento, ela vai precisar:

1. **Ter uma conta no Mercado Pago** — a conta que vai receber o dinheiro das assinaturas. Se já tiver, é essa mesma.
2. **Criar uma aplicação no painel de desenvolvedores do Mercado Pago ("Suas integrações")** — é lá que saem as chaves da integração. Isso é um clique dela, na conta dela; ninguém mais pode fazer isso por ela.
3. **Guardar as chaves no lugar seguro (Secrets), nunca no repositório e nunca no chat.** As chaves são: o Access Token (só fica no servidor, é o segredo que deixa o aplicativo falar com o Mercado Pago), a chave pública (essa pode aparecer na tela, é só para o pagamento) e o segredo do webhook (para conferir os avisos de pagamento). **Nunca mandar senha, chave ou código por mensagem, e nunca colocar no GitHub.**
4. **Confirmar o nome do plano e o que ele libera** (pergunta 3 acima) antes de ligar, porque a assinatura é criada com o valor do plano — R$19,90 por mês, já decidido.

Nada disso é para fazer agora. Quando chegar a hora, a Mumu vai pedir cada passo, um de cada vez, pelo caminho seguro.

## O que acontece depois que ela decidir

1. Os planos e preços escolhidos são cadastrados no banco.
2. O Mercado Pago é ligado (conta dela, com os dados guardados no lugar seguro do Lovable, nunca no repositório).
3. Tudo é testado sem cobrança real antes de ligar de verdade.

## Detalhes técnicos (para quem for implementar)

Ver `docs/ai-admin-database-pending.md`, seção "Commercial subscriptions and payments": tabelas `commercial_plans`, `commercial_plan_prices`, `commercial_subscriptions`, `commercial_coupons`, `commercial_payments` e eventos de webhook; nunca confiar em informação do navegador para ativar assinatura; processar eventos do provedor com verificação de assinatura, idempotência e reconciliação.

Caminho Mercado Pago (documentação pública do Mercado Pago Developers, consultada em 09/12/2026):

- Assinaturas recorrentes: API de Assinaturas / PreApproval — criar o plano e a pré-aprovação (autorização de cobrança recorrente) no servidor, com o Access Token em variável de ambiente no servidor; o Mercado Pago cobra automaticamente a cada ciclo e notifica por webhook (`subscription_preapproval` e `subscription_authorized_payment`).
- Pagamento único, se um dia for preciso: Checkout Pro (preferência de pagamento, cliente paga na página do Mercado Pago e volta) — Pix e boleto entram por aqui, não na assinatura automática.
- Webhook: configurar a URL de notificação na aplicação em "Suas integrações", validar o cabeçalho `x-signature` com o segredo do webhook antes de processar, buscar o pagamento na API do Mercado Pago (não confiar só no corpo do aviso), registrar o evento em `commercial_payment_webhook_events` com o ID do evento do provedor e processar de forma idempotente (o mesmo aviso não pode ativar a assinatura duas vezes).
- Credenciais: Access Token de teste (`TEST-...`) para testar e de produção (`APP_USR-...`) para valer; Public Key no front-end; segredo do webhook no servidor. Tudo em Secrets/variáveis de ambiente — nunca no repositório, nunca no navegador, nunca no chat.
- Antes de ligar: testar com credenciais de teste e com o simulador de notificações do Mercado Pago; validar renovação, cancelamento, reembolso e aviso duplicado.
