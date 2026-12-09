# Decisões comerciais pendentes — Criarte Vendas

**Rascunho preparado em 09/12/2026. Nada aqui está valendo ainda — é só a lista de perguntas para a Risleide escolher depois. Nenhum preço, plano ou cobrança foi definido neste documento.**

## O que já existe hoje

- O aplicativo prevê assinatura mensal, com planos e limites configuráveis (dossiê §1 e §8).
- As tabelas comerciais já existem no banco, mas estão vazias: nenhum plano, preço, assinatura ou cupom cadastrado (confirmado em 07/12/2026).
- O código já tem a estrutura de pagamento pronta para ligar a um provedor, mas o provedor está desativado — não há cobrança real hoje.
- A parte de inteligência artificial está desligada e com orçamento zero. Isso é separado: decidir os preços não liga a IA sozinha.

## O que falta a Risleide decidir

### 1. Quantos planos vai ter?
- Só um plano, ou mais de um (por exemplo, um mais simples e um completo)?
- Nome de cada plano.

### 2. Qual o preço de cada plano?
- Valor mensal em reais de cada plano.
- Vai ter preço anual com desconto, ou só mensal?

### 3. O que cada plano libera?
- Todas as 9 ferramentas em todos os planos, ou algum plano tem menos?
- Quantos créditos de texto e de imagem por mês em cada plano? (Hoje o custo estimado é 0,5 crédito por texto e 2,0 por imagem, mas a quantidade por plano ainda não foi definida.)

### 4. Por onde vai cobrar?
- Qual empresa vai processar o pagamento (o "gateway")? Ainda não foi escolhida.
- A conta nesse serviço e a ligação com o aplicativo precisam ser feitas com a conta dela — não dá para fazer sozinha por aqui.

### 5. Vai ter período de teste grátis?
- Sim ou não? Se sim, quantos dias?

### 6. Cancelamento e reembolso
- Quando a cliente cancela, ela usa até o fim do período já pago ou perde na hora?
- Tem reembolso? Em quais casos?

### 7. Cupom de desconto
- Vai ter cupom no lançamento? Qual desconto e para quem?

### 8. Quando começar a cobrar?
- Só depois de publicar o aplicativo e testar tudo com calma, ou antes?

## O que acontece depois que ela decidir

1. Os planos e preços escolhidos são cadastrados no banco.
2. O provedor de pagamento escolhido é ligado (conta dela, com os dados guardados no lugar seguro do Lovable, nunca no repositório).
3. Tudo é testado sem cobrança real antes de ligar de verdade.

## Detalhes técnicos (para quem for implementar)

Ver `docs/ai-admin-database-pending.md`, seção "Commercial subscriptions and payments": tabelas `commercial_plans`, `commercial_plan_prices`, `commercial_subscriptions`, `commercial_coupons`, `commercial_payments` e eventos de webhook; nunca confiar em informação do navegador para ativar assinatura; processar eventos do provedor com verificação de assinatura, idempotência e reconciliação.
