# Criarte Vendas — integração de banco de dados
Status: proposta de implementação, não provisionada. Conforme AGENTS.md, criar schema e políticas pelo Lovable. Não alterar migrations geradas manualmente.

## Modelo relacional proposto
- auth.users: identidade autenticada; profiles (user_id PK), businesses (owner_id único), preferences (owner_id único).
- products, product_photos, pricings, offers, clients, relationship_events, messages, sales_strategies, revenue_goals, campaigns, generated_images: UUID PK, owner_id obrigatório FK auth.users, created_at, updated_at, legacy_id opcional.
- product_photos/pricings referenciam produtos; relationship_events referenciam clientes. Usar FKs compostas (owner_id, parent_id) para impedir vínculos entre contas.
- plans, plan_features, coupons: configuração administrativa; subscriptions: owner_id, plan_id, status e datas confirmadas pelo provedor financeiro.
- ai_usage: owner_id, tool, operation, timestamp, provider_operation_id único, custo e unidade confirmados no servidor.
- admin_roles: user_id e role; somente servidor autorizado pode atribuir papéis.
- platform_settings e admin_audit_log: alterações administrativas auditadas.
- legacy_imports: owner_id, collection, legacy_id, payload, status; chave única (owner_id, collection, legacy_id), acesso exclusivo via servidor. Importação transacional para tabelas definitivas, sem substituir registros já existentes.

## Segurança obrigatória
Habilitar RLS em todas as tabelas expostas. Para registros pessoais e comerciais, SELECT/DELETE USING (auth.uid() = owner_id); INSERT WITH CHECK (auth.uid() = owner_id); UPDATE USING e WITH CHECK com a mesma condição. Profiles usam user_id. Restringir a authenticated. Impedir alteração de owner_id e validar vínculos compostos. Nenhuma política anônima de dados privados. Planos públicos somente campos autorizados; assinaturas e consumo: leitura própria, escrita exclusivamente pelo servidor confiável. Admin roles e auditoria não podem ser escritos pelo cliente. Ações administrativas verificam sessão e papel no servidor a cada operação; não confiar em localStorage, parâmetros ou metadados editáveis pelo usuário. Privilégios mínimos e auditoria. Chaves de serviço, gateway e webhooks apenas em Secrets.
Buckets privados para fotos, logotipos e imagens; caminho iniciado pelo UUID autenticado, políticas de leitura/escrita/exclusão por proprietário; URLs assinadas de curta duração. Validar tipo e tamanho, nunca publicar imagens privadas.

## Migração progressiva
1. Ativar Cloud e autenticação; definir administradora por processo seguro no servidor.
2. Criar schema, políticas e buckets pelo Lovable; verificar isolamento com duas contas de teste.
3. Implementar adaptador autenticado para CRUD e importação. Identidade vem da sessão, nunca do payload.
4. Mostrar inventário local e pedir confirmação da titularidade e autorização de importação. Navegador compartilhado pode conter dados de outra pessoa: não importar automaticamente.
5. Preservar originais e IDs; mapear profile, products (incluindo pricing e fotos), clients (incluindo histórico), offers, messages, sales-plans (incluindo metas), campaigns e gallery. Extrair imagens para bucket privado; validar referências e conteúdo. Verificar chaves antigas adicionais antes de migrar.
6. Importar em transação idempotente por chave única; conflitos preservam registro remoto e exigem revisão. Confirmar contagens, referências e arquivos antes de marcar migração concluída. Não apagar dados locais automaticamente.
7. Migrar ferramentas uma a uma, começando por perfil e produtos; depois clientes, preços, ofertas, mensagens, estratégias, calendário e galeria. Após ativar conta online, não usar dados locais não vinculados como fallback; limpar cache da sessão ao sair, sem destruir originais ainda não migrados.
8. Assinaturas e IA somente com dados reais de integrações autorizadas.

## Testes de aceitação antes de produção
CRUD e persistência em dois dispositivos; negar acesso anônimo; duas contas distintas não podem ler, criar, atualizar ou excluir registros da outra, nem arquivos ou vínculos; negar promoção de papel e endpoints administrativos; testar migração repetida, conflito, falha parcial, dados inválidos e recuperação; validar exclusão de arquivos e registros relacionados. Verificar políticas diretamente pela API, não apenas interface. Confirmar custos, limites, região, retenção e backup antes de habilitar serviços pagos.

## Estado atual
Não há integração Supabase no código inspecionado. Estado de provisionamento externo não verificado. Nenhum recurso externo criado. O módulo local-migration prepara inventário sem enviar, modificar ou excluir dados. Não há CRUD remoto nem RLS aplicadas ainda. A interface atual permanece local até configuração autorizada.
