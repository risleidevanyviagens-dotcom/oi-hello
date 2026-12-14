import { useEffect, useState } from "react";
import { requestAI } from "../lib/ai-api";
import { generateSalesAI } from "../lib/sales-plan";
import { AppNotice, AppConfirm } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { needs, localPlan, progress, targetUnits, money } from "../lib/sales-plan";
import type { SalesBrief, SalesPlan, SalesProduct, SalesProvider } from "../lib/sales-plan";
export type SalesShortcut =
  | "Criar Ofertas"
  | "Estúdio de Divulgação"
  | "Legendas e Mensagens"
  | "Meus Produtos"
  | "Minhas Clientes";
type Sale = { id: string; amount: number; date: string };
type Saved = {
  id: string;
  brief: SalesBrief;
  plan: SalesPlan;
  done: number[];
  sales: Sale[];
  source: "modelo" | "IA";
};
const key = "criarte-vendas-v1-sales-plans";
const initial: SalesBrief = {
  need: needs[0],
  goal: "",
  deadline: "",
  channel: "WhatsApp",
  discount: false,
  gift: false,
  products: [],
};
const panel =
  "cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6";
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const primary =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const secondary =
  "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
function read<T>(k: string): T[] {
  const x = JSON.parse(localStorage.getItem(k) || "[]");
  if (!Array.isArray(x)) throw Error("Dados inválidos");
  return x;
}
export function SalesToday({
  provider,
  onShortcut,
  campaign,
}: {
  campaign?: { goal: string; date: string; productIds: string[] };
  provider?: SalesProvider;
  onShortcut: (page: SalesShortcut, product?: SalesProduct, brief?: SalesBrief) => void;
}) {
  const [catalog, setCatalog] = useState<SalesProduct[]>([]);
  const [b, setB] = useState<SalesBrief>(initial);
  const [current, setCurrent] = useState<Saved | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [amount, setAmount] = useState("");
  const [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Confirmation | null>(null);
  useEffect(() => {
    try {
      const ps = read<SalesProduct>("criarte-vendas-v1-products");
      setCatalog(ps);
      const list = read<Saved>(key);
      setSaved(list);
      if (campaign) {
        setB({
          ...initial,
          goal: campaign.goal,
          deadline: campaign.date,
          products: ps.filter((p) => campaign.productIds.includes(p.id)),
        });
      } else if (list[0]) {
        setCurrent(list[0]);
        setB(list[0].brief);
      }
      setReady(true);
    } catch {
      fail("Não foi possível carregar os dados.");
    }
  }, [campaign]);
  function fail(s: string) {
    setError(true);
    setNotice(s);
  }
  function ok(s: string) {
    setError(false);
    setNotice(s);
  }
  function change<K extends keyof SalesBrief>(k: K, v: SalesBrief[K]) {
    setB((old) => ({ ...old, [k]: v }));
  }
  function toggle(p: SalesProduct) {
    setB((old) => ({
      ...old,
      products: old.products.some((x) => x.id === p.id)
        ? old.products.filter((x) => x.id !== p.id)
        : [...old.products, p],
    }));
  }
  function editProduct(id: string, k: "stock" | "status" | "price", value: string) {
    setB((old) => ({
      ...old,
      products: old.products.map((p) => (p.id === id ? { ...p, [k]: value } : p)),
    }));
  }
  function persist(next: Saved[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      return true;
    } catch {
      fail("Não foi possível salvar a estratégia.");
      return false;
    }
  }
  function save(s: Saved) {
    if (!ready) return false;
    return persist([s, ...saved.filter((x) => x.id !== s.id)]);
  }
  async function generate(another = false) {
    if (busy || !ready) return;
    if (
      !Number.isFinite(Number(b.goal)) ||
      Number(b.goal) <= 0 ||
      !b.deadline ||
      !b.products.length
    ) {
      fail("Informe a meta, o prazo e selecione os produtos.");
      return;
    }
    setBusy(true);
    try {
      const v = another ? variant + 1 : 0;
      const plan = provider
        ? await provider(b)
        : useAI
          ? await generateSalesAI(b, (data) => requestAI({ data }), v)
          : localPlan(b, v);
      if (!b.products.some((p) => p.id === plan.productId) || !plan.tasks.length)
        throw Error("Estratégia inválida.");
      const next: Saved = {
        id: crypto.randomUUID(),
        brief: b,
        plan,
        done: [],
        sales: [],
        source: provider || useAI ? "IA" : "modelo",
      };
      if (save(next)) {
        setCurrent(next);
        setVariant(v);
        ok("Estratégia criada e salva!");
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível criar a estratégia.");
    } finally {
      setBusy(false);
    }
  }
  function update(next: Saved) {
    if (save(next)) setCurrent(next);
  }
  function record() {
    if (!current) return;
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      fail("Informe um valor de venda positivo.");
      return;
    }
    const next = {
      ...current,
      sales: [
        ...current.sales,
        {
          id: crypto.randomUUID(),
          amount: Math.round(n * 100) / 100,
          date: new Date().toISOString(),
        },
      ],
    };
    if (save(next)) {
      setCurrent(next);
      setAmount("");
      ok("Venda registrada!");
    }
  }
  const p = current?.brief.products.find((x) => x.id === current.plan.productId);
  const stats = current
    ? progress(
        Number(current.brief.goal),
        current.sales.map((s) => s.amount),
      )
    : null;
  const units = current && p ? targetUnits(stats?.remaining || 0, Number(p.price)) : null;
  const shortcuts: SalesShortcut[] = [
    "Criar Ofertas",
    "Estúdio de Divulgação",
    "Legendas e Mensagens",
    "Meus Produtos",
    "Minhas Clientes",
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <AppNotice
        message={
          provider || useAI
            ? "Mentoria com IA sujeita à autorização e aos limites da conta."
            : "Planejamento local por regras e modelos, sem IA."
        }
      />
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          1. O que você precisa hoje?
        </h2>
        <fieldset disabled={busy} className="space-y-3">
          {needs.map((n) => (
            <label
              key={n}
              className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] p-4"
            >
              <input
                type="radio"
                className="h-6 w-6 shrink-0 accent-[#895A68]"
                name="need"
                checked={b.need === n}
                onChange={() => change("need", n)}
              />
              {n}
            </label>
          ))}
        </fieldset>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          2. Sua meta e produtos
        </h2>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm">
            Meta de faturamento (R$)
            <input
              type="number"
              min="0.01"
              step="0.01"
              className={input}
              value={b.goal}
              onChange={(e) => change("goal", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Prazo para atingir a meta
            <input
              type="date"
              className={input}
              value={b.deadline}
              onChange={(e) => change("deadline", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Canal de vendas
            <select
              className={input}
              value={b.channel}
              onChange={(e) => change("channel", e.target.value as SalesBrief["channel"])}
            >
              <option>WhatsApp</option>
              <option>Instagram</option>
            </select>
          </label>
          <p className="font-medium">Produtos disponíveis ou sob encomenda</p>
          {!catalog.length && (
            <p className="text-sm">
              Você ainda não cadastrou nenhum produto. Cadastre um produto em “Meus Produtos” para
              montar seu plano de vendas aqui.
            </p>
          )}
          {catalog.map((p) => (
            <label
              key={p.id}
              className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] px-4 py-3"
            >
              <input
                type="checkbox"
                className="h-6 w-6 shrink-0 accent-[#895A68]"
                checked={b.products.some((x) => x.id === p.id)}
                onChange={() => toggle(p)}
              />
              {p.name} — {p.price ? money(Number(p.price)) : "Sem preço"}
            </label>
          ))}
          {b.products.map((p) => (
            <div
              key={p.id}
              className="space-y-2 rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] p-4"
            >
              <p className="font-medium">{p.name}</p>
              <label className="block text-sm">
                Disponibilidade
                <select
                  className={input}
                  value={p.status}
                  onChange={(e) => editProduct(p.id, "status", e.target.value)}
                >
                  <option>Pronta entrega</option>
                  <option>Sob encomenda</option>
                  <option>Indisponível</option>
                </select>
              </label>
              <label className="block text-sm">
                Estoque disponível
                <input
                  type="number"
                  min="0"
                  step="1"
                  className={input}
                  value={p.stock || ""}
                  onChange={(e) => editProduct(p.id, "stock", e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Preço de venda (R$)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={input}
                  value={p.price || ""}
                  onChange={(e) => editProduct(p.id, "price", e.target.value)}
                />
              </label>
            </div>
          ))}
          <p className="text-xs">Ajustes aqui valem apenas para esta estratégia.</p>
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[#895A68]"
              checked={b.discount}
              onChange={(e) => change("discount", e.target.checked)}
            />
            Posso oferecer desconto
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[#895A68]"
              checked={b.gift}
              onChange={(e) => change("gift", e.target.checked)}
            />
            Posso oferecer brinde
          </label>
        </fieldset>
        {!provider && (
          <label className="flex min-h-12 items-center gap-3 text-base">
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[#895A68]"
              checked={useAI}
              disabled={busy}
              onChange={(e) => setUseAI(e.target.checked)}
            />
            Usar mentoria personalizada com IA
          </label>
        )}
        <button className={primary} disabled={busy || !ready} onClick={() => generate()}>
          {busy ? "Preparando…" : "Criar estratégia"}
        </button>
        <AppNotice message={notice} error={error} />
      </section>
      {current && stats && (
        <>
          <section className={panel}>
            <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
              3. Sua estratégia
            </h2>
            <p className="text-xs">
              {current.source === "IA" ? "Gerada com IA" : "Plano local, sem IA"} · Prazo:{" "}
              {current.brief.deadline.split("-").reverse().join("/")}
            </p>
            <p>{current.plan.strategy}</p>
            <p className="font-semibold">Oferta sugerida</p>
            <p>{current.plan.offer}</p>
            <p className="font-semibold">
              Tarefas ({current.done.length}/{current.plan.tasks.length})
            </p>
            {current.plan.tasks.map((t, i) => (
              <label key={i} className="flex gap-2 rounded-2xl bg-[#FDF3F6] p-4">
                <input
                  type="checkbox"
                  className="h-6 w-6 shrink-0 accent-[#895A68]"
                  checked={current.done.includes(i)}
                  onChange={() =>
                    update({
                      ...current,
                      done: current.done.includes(i)
                        ? current.done.filter((x) => x !== i)
                        : [...current.done, i],
                    })
                  }
                />
                <span className={current.done.includes(i) ? "line-through" : ""}>{t}</span>
              </label>
            ))}
            {[
              ["Mensagem de divulgação", current.plan.message],
              ["Sequência de stories", current.plan.stories.join("\n\n")],
              ["Abordagem de clientes", current.plan.approach],
              ["Fechamento de venda", current.plan.closing],
            ].map(([title, value]) => (
              <div key={title}>
                <h3 className="font-semibold">{title}</h3>
                <textarea
                  aria-label={title}
                  readOnly
                  className={input + " min-h-28"}
                  value={value}
                />
                <button
                  className={secondary}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(value);
                      ok("Texto copiado!");
                    } catch {
                      fail("Selecione e copie o texto manualmente.");
                    }
                  }}
                >
                  Copiar
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={() => {
                  if (save(current)) ok("Estratégia salva!");
                }}
              >
                Salvar estratégia
              </button>
              <button className={secondary} disabled={busy} onClick={() => generate(true)}>
                Gerar nova estratégia
              </button>
            </div>
            <p className="text-xs">Uma nova estratégia mantém a anterior no histórico.</p>
          </section>
          <section className={panel}>
            <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
              4. Acompanhe sua meta
            </h2>
            <div className="rounded-2xl bg-[#FDF3F6] p-4">
              <p>Faturamento registrado</p>
              <p className="text-2xl font-semibold">
                {money(stats.total)} / {money(Number(current.brief.goal))}
              </p>
              <progress
                className="w-full accent-[#895A68]"
                max={100}
                value={Math.min(100, stats.percent)}
              />
              <p>
                {stats.percent.toFixed(1)}% da meta · Faltam {money(stats.remaining)}
              </p>
              {units !== null && (
                <p>
                  Equivalente a {units} unidade(s) de {p?.name} pelo preço informado.
                </p>
              )}
            </div>
            <label className="block text-sm">
              Valor da venda realizada (R$)
              <input
                className={input}
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button className={primary} onClick={record}>
              Registrar venda
            </button>
            {current.sales.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 border-b pb-2">
                <span>
                  {money(s.amount)} · {new Date(s.date).toLocaleDateString("pt-BR")}
                </span>
                <button
                  className={secondary}
                  onClick={() =>
                    setPending({
                      title: "Excluir registro de venda?",
                      message: "O valor será retirado do progresso da meta.",
                      action: () =>
                        update({ ...current, sales: current.sales.filter((x) => x.id !== s.id) }),
                    })
                  }
                >
                  Excluir
                </button>
              </div>
            ))}
            <p className="text-xs">
              Faturamento registrado manualmente, não representa lucro nem baixa automática de
              estoque.
            </p>
          </section>
        </>
      )}
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          Atalhos para executar
        </h2>
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((s) => (
            <button
              key={s}
              className={secondary}
              onClick={() => onShortcut(s, p || b.products[0], current?.brief || b)}
            >
              {s}
            </button>
          ))}
        </div>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">Estratégias salvas</h2>
        {saved.length === 0 && (
          <p className="text-sm text-[#895A68]">
            Você ainda não salvou nenhuma estratégia. Monte seu plano acima e toque em “Salvar
            estratégia” para vê-lo aqui.
          </p>
        )}
        {saved.map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
          >
            <span>
              {s.brief.need} · {money(Number(s.brief.goal))}
            </span>
            <button
              className={secondary}
              onClick={() => {
                setCurrent(s);
                setB(s.brief);
              }}
            >
              Abrir
            </button>
          </div>
        ))}
        <p className="text-xs">Dados salvos neste navegador.</p>
        <AppNotice message={notice} error={error} />
      </section>
      <AppConfirm pending={pending} onClose={() => setPending(null)} />
    </div>
  );
}
