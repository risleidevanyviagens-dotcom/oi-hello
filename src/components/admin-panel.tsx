import { useState } from "react";
const sections = [
  {
    name: "Visão geral",
    items: [
      "Total de usuárias cadastradas",
      "Novas usuárias",
      "Assinantes ativas",
      "Assinaturas canceladas",
      "Assinaturas vencidas",
      "Faturamento mensal",
      "Receita recorrente mensal",
      "Custos de utilização da inteligência artificial",
    ],
    dependency: "Banco de dados, pagamentos e registro de operações de IA.",
  },
  {
    name: "Usuárias",
    items: [
      "Consultar usuárias cadastradas",
      "Buscar por nome ou e-mail",
      "Visualizar dados da conta",
      "Consultar plano contratado",
      "Consultar status da assinatura",
      "Liberar acesso manualmente",
      "Suspender acesso",
      "Conceder acesso gratuito ou temporário",
    ],
    dependency: "Autenticação, permissões administrativas e banco de dados.",
  },
  {
    name: "Planos",
    items: [
      "Nome dos planos",
      "Valores das assinaturas",
      "Funcionalidades de cada plano",
      "Limite mensal de textos",
      "Limite mensal de imagens",
      "Período de teste gratuito",
      "Cupons promocionais",
      "Periodicidade de renovação",
      "Ativar ou desativar plano",
    ],
    dependency: "Banco de dados e integração financeira.",
  },
  {
    name: "Assinaturas",
    items: [
      "Assinantes ativos",
      "Assinaturas vencidas",
      "Assinaturas canceladas",
      "Vencimentos e renovações",
      "Ativação manual",
      "Suspensão e cancelamento",
      "Acesso gratuito ou temporário",
      "Histórico individual",
    ],
    dependency: "Registros de assinaturas e permissões administrativas.",
  },
  {
    name: "Financeiro",
    items: [
      "Faturamento confirmado",
      "Receita recorrente mensal",
      "Custos reais de IA",
      "Histórico de pagamentos",
      "Pagamentos Pix e cartão",
      "Pagamentos pendentes e inadimplência",
      "Renovações confirmadas",
      "Reembolsos",
      "Contestações de pagamento",
      "Receita líquida de estornos",
      "Integração com plataforma de pagamentos",
    ],
    dependency: "Registros financeiros e provedor de pagamentos.",
  },
  {
    name: "Inteligência artificial",
    items: [
      "Quantidade de textos gerados",
      "Quantidade de imagens geradas",
      "Consumo por usuária",
      "Consumo por ferramenta",
      "Custo estimado por operação",
      "Custo total mensal",
      "Limites de utilização",
    ],
    dependency: "Gateway de IA, registro de operações e custos reais.",
  },
  {
    name: "Configurações",
    items: [
      "Publicar avisos",
      "Ativar ou desativar ferramentas",
      "Períodos de manutenção",
      "Informações de suporte",
      "Termos de uso",
      "Política de privacidade",
    ],
    dependency: "Banco de dados e autorização administrativa no servidor.",
  },
];
export function AdminPanel() {
  const [tab, setTab] = useState(0);
  const section = sections[tab];
  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-5 bg-[#FFF7F1] p-5 text-[#563944]">
      <header>
        <p className="text-sm text-[#895A68]">Criarte Vendas · Administração</p>
        <h1 className="text-3xl font-semibold">Painel Administrativo</h1>
        <p className="mt-2 text-sm">Estrutura inicial. Nenhum dado operacional está conectado.</p>
      </header>
      <nav aria-label="Seções administrativas" className="flex flex-wrap gap-2">
        {sections.map((s, i) => (
          <button
            key={s.name}
            aria-pressed={i === tab}
            onClick={() => setTab(i)}
            className={
              "rounded-xl border border-[#C68C9D] px-4 py-2 text-sm " +
              (i === tab ? "bg-[#895A68] text-white" : "bg-white")
            }
          >
            {s.name}
          </button>
        ))}
      </nav>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{section.name}</h2>
        <p className="rounded-xl bg-[#F5DFE5] p-3 text-sm">
          Integração pendente: {section.dependency}
        </p>
        {tab === 1 && (
          <label className="block text-sm">
            Buscar por nome ou e-mail
            <input
              disabled
              placeholder="Disponível após integração"
              className="mt-1 block w-full rounded-xl border border-[#C68C9D] bg-white p-3"
            />
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {section.items.map((item) => (
            <article key={item} className="rounded-2xl border border-[#F5DFE5] bg-white p-4">
              <h3 className="font-medium">{item}</h3>
              {["Visão geral", "Financeiro", "Inteligência artificial"].includes(section.name) ? (
                <p className="mt-3 text-lg text-[#895A68]">Não disponível</p>
              ) : (
                <button
                  disabled
                  className="mt-3 rounded-xl bg-[#F5DFE5] px-3 py-2 text-sm text-[#895A68]"
                >
                  Aguardando integração
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
