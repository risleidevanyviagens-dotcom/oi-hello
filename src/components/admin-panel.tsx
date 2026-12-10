import { useEffect, useState } from "react";
import { getAdminData, getAdminHistory, manageAdmin } from "../lib/admin-management";
import { CommercialSubscriptions } from "./commercial-subscriptions";
import { IndividualAccess } from "./individual-access";
import { IMAGE_MODEL, TEXT_MODEL, allowedModels } from "../lib/ai-models";
import { toolNames } from "../lib/individual-access";
import type { ModelKind } from "../lib/ai-contract";
const modelLabels = {
  text: "Geração de textos",
  imageCreate: "Criação de imagens",
  imageEdit: "Edição de imagens",
} as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const operationLabels: Record<(typeof toolNames)[number], string> = {
  offers: "Ofertas",
  messages: "Mensagens",
  "sales-today": "Preciso Vender Hoje",
  calendar: "Calendário",
  "image-edit": "Edição de imagem",
  "image-banner": "Banner",
  "image-social": "Imagem para redes sociais",
};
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
  const [selectedModels, setSelectedModels] = useState<Partial<Record<ModelKind, string>>>({});
  const section = sections[tab];
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminData>> | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [texts, setTexts] = useState("0");
  const [images, setImages] = useState("0");
  const [enabled, setEnabled] = useState(false);
  const [user, setUser] = useState("");
  const [plan, setPlan] = useState("");
  const [end, setEnd] = useState("");
  async function load() {
    try {
      setData(await getAdminData());
    } catch {
      setData(null);
      setNotice("Não foi possível consultar os dados administrativos.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function change(command: NonNullable<Parameters<typeof manageAdmin>[0]>["data"]) {
    setBusy(true);
    setNotice("");
    try {
      await manageAdmin({ data: command });
      await load();
      setNotice("Alteração enviada ao servidor.");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Alteração não realizada.");
    } finally {
      setBusy(false);
    }
  }
  const field = "rounded-xl border border-[#C68C9D] bg-white p-2";
  const action = "rounded-xl bg-[#895A68] px-4 py-2 text-white disabled:opacity-50";
  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-5 bg-[#FFF7F1] p-5 text-[#563944]">
      <header>
        <p className="text-sm text-[#895A68]">Criarte Vendas · Administração</p>
        <h1 className="text-3xl font-semibold">Painel Administrativo</h1>
        <p className="mt-2 text-sm">Dados administrativos disponíveis no servidor.</p>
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
      <p role="status">{notice}</p>
      {data && (
        <section className="space-y-4 rounded-2xl bg-white p-4">
          {tab === 0 && <p>Usuárias na primeira página: {data.users.length} (até 100).</p>}
          {tab === 1 && (
            <>
              <input
                className={field}
                placeholder="Buscar e-mail ou ID"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {data.users
                .filter((u) => (u.email + u.id).toLowerCase().includes(search.toLowerCase()))
                .map((u) => (
                  <p key={u.id}>
                    {u.email || u.id} —{" "}
                    {data.assignments.find((a) => a.user_id === u.id)?.status || "Sem plano de IA"}
                  </p>
                ))}
            </>
          )}
          {tab === 1 && <IndividualAccess users={data.users} />}
          {tab === 2 && (
            <fieldset disabled={busy} className="grid gap-2">
              <legend>Planos de consumo de IA</legend>
              {data.plans.map((p) => (
                <button
                  key={p.id}
                  className={field}
                  onClick={() => {
                    setId(p.id);
                    setName(p.name);
                    setTexts(String(p.text_limit));
                    setImages(String(p.image_limit));
                    setEnabled(p.enabled);
                  }}
                >
                  {p.name} — {p.text_limit} textos / {p.image_limit} imagens
                </button>
              ))}
              <label>
                ID <input className={field} value={id} onChange={(e) => setId(e.target.value)} />
              </label>
              <label>
                Nome{" "}
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Textos{" "}
                <input
                  className={field}
                  type="number"
                  min="0"
                  value={texts}
                  onChange={(e) => setTexts(e.target.value)}
                />
              </label>
              <label>
                Imagens{" "}
                <input
                  className={field}
                  type="number"
                  min="0"
                  value={images}
                  onChange={(e) => setImages(e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                />{" "}
                Plano ativo
              </label>
              <button
                className={action}
                onClick={() =>
                  change({
                    action: "plan",
                    id,
                    name,
                    text_limit: Number(texts),
                    image_limit: Number(images),
                    enabled,
                  })
                }
              >
                Salvar plano
              </button>
            </fieldset>
          )}
          {tab === 3 && (
            <>
              <CommercialSubscriptions users={data.users} />
              <fieldset disabled={busy} className="grid gap-2">
                <legend>Acesso individual à IA</legend>
                <select className={field} value={user} onChange={(e) => setUser(e.target.value)}>
                  <option value="">Selecione usuária</option>
                  {data.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email || u.id}
                    </option>
                  ))}
                </select>
                <select className={field} value={plan} onChange={(e) => setPlan(e.target.value)}>
                  <option value="">Selecione plano</option>
                  {data.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <label>
                  Vencimento{" "}
                  <input
                    className={field}
                    type="date"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
                {(["active", "trial", "suspended", "cancelled"] as const).map((status) => (
                  <button
                    key={status}
                    className={action}
                    disabled={!user || !plan || !end}
                    onClick={() =>
                      change({
                        action: "assign",
                        user_id: user,
                        plan_id: plan,
                        status,
                        ends_at: new Date(end + "T23:59:59-03:00").toISOString(),
                      })
                    }
                  >
                    {
                      {
                        active: "Liberar acesso",
                        trial: "Acesso temporário",
                        suspended: "Suspender",
                        cancelled: "Cancelar",
                      }[status]
                    }
                  </button>
                ))}
              </fieldset>
            </>
          )}
          {(tab === 4 || tab === 5 || tab === 6) && (
            <>
              <p>
                Orçamento registrado: {data.settings?.monthly_budget_credits ?? "Indisponível"}{" "}
                créditos.
              </p>
              <p>Orçamento autorizado: US$ 0,00. Geração real permanece bloqueada.</p>
              <label className="grid gap-2">
                Limite mensal autorizado (créditos)
                <input className={field} type="number" value={0} readOnly />
              </label>
              <button
                className={action}
                disabled={busy}
                onClick={() => change({ action: "budget", credits: 0 })}
              >
                Salvar orçamento zerado
              </button>
              <button
                className={action}
                disabled={busy}
                onClick={() => change({ action: "disable" })}
              >
                Bloquear IA e zerar orçamento de créditos
              </button>
              {data.models.map((m) => (
                <p key={m.kind}>
                  {m.kind}: {m.model} — {m.enabled ? "Configurado como ativo" : "Desativado"}
                </p>
              ))}
              {tab === 5 && (
                <fieldset disabled={busy} className="grid gap-2">
                  <legend>Seleção de modelos de IA</legend>
                  {(Object.keys(modelLabels) as ModelKind[]).map((kind) => {
                    const model =
                      selectedModels[kind] ?? data.models.find((m) => m.kind === kind)?.model ?? "";
                    return (
                      <div key={kind} className="grid gap-2">
                        <label htmlFor={`model-${kind}`}>{modelLabels[kind]}</label>
                        <select
                          id={`model-${kind}`}
                          className={field}
                          value={model}
                          onChange={(e) =>
                            setSelectedModels((previous) => ({
                              ...previous,
                              [kind]: e.target.value,
                            }))
                          }
                        >
                          <option value="">Selecione um modelo permitido</option>
                          {allowedModels[kind].map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <button
                          className={action}
                          disabled={!allowedModels[kind].includes(model)}
                          onClick={() => change({ action: "model", kind, model })}
                        >
                          Salvar modelo (sem ativar IA)
                        </button>
                      </div>
                    );
                  })}
                </fieldset>
              )}
              {tab === 5 && <ConsumptionHistory />}
            </>
          )}
        </section>
      )}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{section.name}</h2>
        <p className="rounded-xl bg-[#F5DFE5] p-3 text-sm">
          Indicadores adicionais dependem de: {section.dependency}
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

function ConsumptionHistory() {
  const [page, setPage] = useState(0);
  const [userId, setUserId] = useState("");
  const [operation, setOperation] = useState("");
  const [model, setModel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [history, setHistory] = useState<Awaited<ReturnType<typeof getAdminHistory>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [filterError, setFilterError] = useState("");
  useEffect(() => {
    let active = true;
    setHistory(null);
    setFailed(false);
    setFilterError("");
    if (userId && !uuidPattern.test(userId)) {
      setFilterError("Informe um ID de usuária válido.");
      return;
    }
    if (startDate && endDate && startDate > endDate) {
      setFilterError("A data inicial deve ser anterior ou igual à data final.");
      return;
    }
    const data = {
      page,
      ...(userId ? { userId } : {}),
      ...(operation ? { operation: operation as (typeof toolNames)[number] } : {}),
      ...(model ? { model: model as typeof TEXT_MODEL | typeof IMAGE_MODEL } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    };
    void getAdminHistory({ data })
      .then((result) => {
        if (active) setHistory(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [page, userId, operation, model, startDate, endDate]);
  function clearFilters() {
    setUserId("");
    setOperation("");
    setModel("");
    setStartDate("");
    setEndDate("");
    setPage(0);
  }
  const field = "rounded-xl border border-[#C68C9D] bg-white p-2";
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">Histórico de consumo de IA</h3>
      <fieldset className="grid gap-2 rounded-xl border border-[#F5DFE5] p-3 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Filtros</legend>
        <label className="block text-sm">
          ID da usuária
          <input
            className={`${field} mt-1 block w-full`}
            placeholder="Cole o ID da usuária"
            value={userId}
            onChange={(e) => {
              setUserId(e.target.value.trim());
              setPage(0);
            }}
          />
        </label>
        <label className="block text-sm">
          Ferramenta
          <select
            className={`${field} mt-1 block w-full`}
            value={operation}
            onChange={(e) => {
              setOperation(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todas as ferramentas</option>
            {toolNames.map((tool) => (
              <option key={tool} value={tool}>
                {operationLabels[tool]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Modelo
          <select
            className={`${field} mt-1 block w-full`}
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todos os modelos</option>
            <option value={TEXT_MODEL}>{TEXT_MODEL}</option>
            <option value={IMAGE_MODEL}>{IMAGE_MODEL}</option>
          </select>
        </label>
        <label className="block text-sm">
          De
          <input
            className={`${field} mt-1 block w-full`}
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label className="block text-sm">
          Até
          <input
            className={`${field} mt-1 block w-full`}
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <button
          type="button"
          className="self-end rounded-xl bg-[#F5DFE5] px-3 py-2 text-sm text-[#895A68]"
          onClick={clearFilters}
        >
          Limpar filtros
        </button>
      </fieldset>
      {filterError && <p role="alert">{filterError}</p>}
      {failed && <p role="alert">Não foi possível consultar o histórico.</p>}
      {!history && !failed && !filterError && <p>Carregando histórico...</p>}
      {history && (
        <>
          <p>Total de operações registradas: {history.count}</p>
          {history.count === 0 && (
            <p>
              {userId || operation || model || startDate || endDate
                ? "Nenhuma operação registrada para esses filtros. Ajuste os filtros ou toque em “Limpar filtros” para ver todas as operações."
                : "Ainda não há operações registradas."}
            </p>
          )}
          {history.rows.map((o) => (
            <div key={o.id} className="rounded-xl border border-[#F5DFE5] p-2 text-sm">
              <p>
                {o.created_at} — {o.user_id}
              </p>
              <p>
                {o.operation} — {o.model} — {o.status}
              </p>
              <p>
                Créditos estimados: {o.estimated_credits}; reais:{" "}
                {o.actual_credits ?? "Não confirmado"}
              </p>
            </div>
          ))}
          <p>Página {page + 1}</p>
          <button disabled={page === 0} onClick={() => setPage(page - 1)}>
            Anterior
          </button>{" "}
          <button disabled={(page + 1) * 50 >= history.count} onClick={() => setPage(page + 1)}>
            Próxima
          </button>
        </>
      )}
    </section>
  );
}
