import { useEffect, useState } from "react";
import { requestAI } from "../lib/ai-api";
import { AppNotice } from "./app-confirm";
import {
  occasions,
  daysUntil,
  shift,
  newCampaign,
  tasks,
  validCampaign,
  generateCalendarAI,
} from "../lib/commercial-calendar";
import type {
  Campaign,
  CalendarProvider,
  CampaignAdvice,
  Occasion,
} from "../lib/commercial-calendar";
export type CalendarShortcut =
  | "Criar Ofertas"
  | "Estúdio de Divulgação"
  | "Legendas e Mensagens"
  | "Preciso Vender Hoje"
  | "Meus Produtos";
const key = "criarte-vendas-v1-campaigns";
const panel =
    "cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6",
  input =
    "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]",
  button =
    "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50",
  primary =
    "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const months = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const fmt = (s: string) => s.split("-").reverse().join("/");
export function CommercialCalendar({
  provider,
  onShortcut,
}: {
  provider?: CalendarProvider;
  onShortcut: (page: CalendarShortcut, c: Campaign, productId: string) => void;
}) {
  const now = new Date(),
    today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const [year, setYear] = useState(now.getFullYear());
  const [catalog, setCatalog] = useState<Record<string, string>[]>([]);
  const [saved, setSaved] = useState<Campaign[]>([]);
  const [c, setC] = useState<Campaign | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [segment, setSegment] = useState("");
  const [advice, setAdvice] = useState<CampaignAdvice | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeProduct, setActiveProduct] = useState("");
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("criarte-vendas-v1-products") || "[]"),
        s = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(p) || !Array.isArray(s)) throw Error();
      setCatalog(p);
      setSaved(s);
      setReady(true);
    } catch {
      setError(true);
      setNotice("Não foi possível carregar os dados.");
    }
  }, []);
  function open(o: Occasion) {
    const next =
      saved.find((x) => x.occasion.id === o.id && x.occasion.date === o.date) || newCampaign(o);
    setC(next);
    setActiveProduct(next.productIds[0] || "");
    setAdvice(next.advice || null);
    setNotice("");
  }
  function save() {
    if (!c || !ready) return false;
    if (!validCampaign(c)) {
      setError(true);
      setNotice("Confira a meta e os prazos da campanha.");
      return false;
    }
    try {
      const next = [
        { ...c, advice: advice || undefined },
        ...saved.filter(
          (x) => x.occasion.id !== c.occasion.id || x.occasion.date !== c.occasion.date,
        ),
      ];
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      setError(false);
      setNotice("Planejamento salvo!");
      return true;
    } catch {
      setError(true);
      setNotice("Não foi possível salvar.");
      return false;
    }
  }
  async function suggest() {
    if (!c || busy || !ready) return;
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      setAdvice(
        provider
          ? await provider({
              occasion: c.occasion,
              products: catalog.filter((p) => c.productIds.includes(p.id)),
              segment,
            })
          : await generateCalendarAI(c, catalog, segment, today, (data) => requestAI({ data })),
      );
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "Não foi possível obter sugestões da IA.");
    } finally {
      setBusy(false);
    }
  }
  const dates = occasions(year);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className={panel}>
        <div className="flex items-center justify-between">
          <button className={button} disabled={year <= 1900} onClick={() => setYear(year - 1)}>
            Anterior
          </button>
          <h2 className="text-xl font-semibold tracking-tight text-[#563944]">{year}</h2>
          <button className={button} disabled={year >= 2100} onClick={() => setYear(year + 1)}>
            Próximo
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {months.map((m, i) => (
            <div key={m} className="rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] p-4">
              <h3 className="font-semibold">{m}</h3>
              {dates
                .filter((o) => Number(o.date.slice(5, 7)) === i + 1)
                .map((o) => (
                  <button
                    key={o.id}
                    className="mt-2 block min-h-12 w-full rounded-2xl bg-[#FDF3F6] px-4 py-3 text-left text-base text-[#563944] transition hover:bg-[#F5DFE5] active:scale-[0.99]"
                    disabled={busy}
                    onClick={() => open(o)}
                  >
                    {fmt(o.date).slice(0, 5)} — {o.name}
                    {o.approximate ? " (referência)" : ""}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </section>
      {c && (
        <>
          <section className={panel}>
            <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
              {c.occasion.name} — {fmt(c.occasion.date)}
            </h2>
            <p>
              {daysUntil(c.occasion.date, today) > 0
                ? "Faltam " + daysUntil(c.occasion.date, today) + " dias"
                : daysUntil(c.occasion.date, today) === 0
                  ? "É hoje!"
                  : "Data já passou."}
            </p>
            {c.occasion.approximate && (
              <p className="text-xs">Data de referência; ajuste sua campanha conforme a região.</p>
            )}
            <p>Começar planejamento: {fmt(shift(c.occasion.date, -60))}</p>
            <p>Iniciar produção: {fmt(shift(c.occasion.date, -30))}</p>
            <p>Começar divulgação: {fmt(shift(c.occasion.date, -21))}</p>
            <p className="text-xs">Sugestões de antecedência, não prazos obrigatórios.</p>
            <AppNotice
              message={
                advice ? "Sugestões da IA conectada." : "Sugestões editoriais locais, sem IA."
              }
            />
            <p>
              <strong>Produtos:</strong> {advice?.products || c.occasion.products}
            </p>
            <p>
              <strong>Campanha:</strong> {advice?.offer || c.occasion.offer}
            </p>
            <p>
              <strong>Estratégia:</strong> {advice?.strategy || c.occasion.strategy}
            </p>
            <label className="block text-sm">
              Segmento artesanal
              <input
                className={input}
                value={segment}
                disabled={busy}
                onChange={(e) => {
                  setAdvice(null);
                  setSegment(e.target.value);
                }}
                placeholder="Ex.: papelaria personalizada"
              />
            </label>
            <p className="text-xs">
              Selecione os produtos e ajuste os prazos abaixo antes de personalizar. A geração
              depende da autorização e dos limites da conta.
            </p>
            <button className={button} disabled={busy || !ready} onClick={suggest}>
              {busy ? "Preparando campanha..." : "Personalizar com IA"}
            </button>
            <AppNotice message={notice} error={error} />
          </section>
          <section className={panel}>
            <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
              Planejamento da campanha
            </h2>
            <p>Selecione seus produtos</p>
            {catalog.map((p) => (
              <label
                key={p.id}
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] px-4 py-3"
              >
                <input
                  type="checkbox"
                  className="h-6 w-6 shrink-0 accent-[#895A68]"
                  disabled={busy}
                  checked={c.productIds.includes(p.id)}
                  onChange={() => {
                    const ids = c.productIds.includes(p.id)
                      ? c.productIds.filter((id) => id !== p.id)
                      : [...c.productIds, p.id];
                    setAdvice(null);
                    setC({ ...c, productIds: ids });
                    setActiveProduct(ids[0] || "");
                  }}
                />
                {p.name}
              </label>
            ))}
            {!catalog.length && (
              <p className="text-sm">
                Você ainda não cadastrou nenhum produto. Cadastre um produto em “Meus Produtos” para
                montar esta campanha.
              </p>
            )}
            <label className="block text-sm">
              Meta de faturamento (R$)
              <input
                className={input}
                type="number"
                min="0.01"
                step="0.01"
                value={c.goal}
                disabled={busy}
                onChange={(e) => {
                  setAdvice(null);
                  setC({ ...c, goal: e.target.value });
                }}
              />
            </label>
            <label className="block text-sm">
              Prazo para produção
              <input
                className={input}
                type="date"
                value={c.production}
                disabled={busy}
                onChange={(e) => {
                  setAdvice(null);
                  setC({ ...c, production: e.target.value });
                }}
              />
            </label>
            <label className="block text-sm">
              Início da divulgação
              <input
                className={input}
                type="date"
                value={c.promotion}
                disabled={busy}
                onChange={(e) => {
                  setAdvice(null);
                  setC({ ...c, promotion: e.target.value });
                }}
              />
            </label>
            <p className="font-semibold">
              Etapas ({c.done.length}/{tasks.length})
            </p>
            {tasks.map((t, i) => (
              <label key={t} className="flex gap-2 rounded-2xl bg-[#FDF3F6] p-4">
                <input
                  type="checkbox"
                  className="h-6 w-6 shrink-0 accent-[#895A68]"
                  checked={c.done.includes(i)}
                  onChange={() =>
                    setC({
                      ...c,
                      done: c.done.includes(i) ? c.done.filter((x) => x !== i) : [...c.done, i],
                    })
                  }
                />
                <span className={c.done.includes(i) ? "line-through" : ""}>{t}</span>
              </label>
            ))}
            <button className={primary} disabled={!ready} onClick={save}>
              Salvar planejamento
            </button>
            <AppNotice message={notice} error={error} />
          </section>
          <section className={panel}>
            <h2 className="font-semibold">Executar campanha</h2>
            <label className="block text-sm">
              Produto para os atalhos
              <select
                className={input}
                value={activeProduct}
                onChange={(e) => setActiveProduct(e.target.value)}
              >
                <option value="">Selecionar depois</option>
                {catalog
                  .filter((p) => c.productIds.includes(p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  "Criar Ofertas",
                  "Estúdio de Divulgação",
                  "Legendas e Mensagens",
                  "Preciso Vender Hoje",
                  "Meus Produtos",
                ] as const
              ).map((p) => (
                <button
                  key={p}
                  className={button}
                  onClick={() => {
                    if (save()) onShortcut(p, c, activeProduct);
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      <section className={panel}>
        <h2 className="font-semibold">Campanhas salvas</h2>
        {saved.map((s) => (
          <button
            key={s.occasion.id + s.occasion.date}
            className={button + " block w-full text-left"}
            disabled={busy}
            onClick={() => {
              setYear(Number(s.occasion.date.slice(0, 4)));
              open(s.occasion);
            }}
          >
            {s.occasion.name} — {fmt(s.occasion.date)} · {s.done.length}/{tasks.length} tarefas
          </button>
        ))}
        <p className="text-xs">Planejamentos salvos neste navegador.</p>
        {!c && <AppNotice message={notice} error={error} />}
      </section>
    </div>
  );
}
