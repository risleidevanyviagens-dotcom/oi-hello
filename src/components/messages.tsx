import { useEffect, useState } from "react";
import { requestAI } from "../lib/ai-api";
import { createAICopyProvider } from "../lib/messages";
import { AppNotice, AppConfirm } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { contentTypes, tones, initialBrief, localCopy } from "../lib/messages";
import type { Brief, MessageSeed, MessageAction, CopyProvider } from "../lib/messages";
import { calculateOffer, offerMessage, brl } from "../lib/offers";
import type { OfferDraft } from "../lib/offers";
type Product = Record<string, string>;
type SavedOffer = { id: string; draft: OfferDraft };
type RecordMessage = {
  id: string;
  brief: Brief;
  text: string;
  favorite: boolean;
  date: string;
  source: "modelo" | "IA";
};
const key = "criarte-vendas-v1-messages";
const panel =
  "cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6";
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const primary =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const secondary =
  "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
function read<T>(k: string): T[] {
  const data = JSON.parse(localStorage.getItem(k) || "[]");
  if (!Array.isArray(data)) throw Error("Dados inválidos");
  return data;
}
function productBrief(p: Product): MessageSeed {
  return {
    productId: p.id,
    offerId: "",
    product: p.name,
    benefits: p.description || "",
    terms: [
      p.price !== undefined && p.price !== "" && Number.isFinite(Number(p.price))
        ? "Preço: " + brl(Number(p.price))
        : "",
      p.status || "",
      p.deadline ? "Prazo de produção: " + p.deadline : "",
    ]
      .filter(Boolean)
      .join("\n"),
    extra: "",
  };
}
export function Messages({
  seed,
  provider,
  onBack,
}: {
  seed: MessageSeed | null;
  provider?: CopyProvider;
  onBack?: () => void;
}) {
  const [b, setB] = useState<Brief>({ ...initialBrief, ...seed });
  const [products, setProducts] = useState<Product[]>([]);
  const [offers, setOffers] = useState<SavedOffer[]>([]);
  const [history, setHistory] = useState<RecordMessage[]>([]);
  const [text, setText] = useState("");
  const [id, setId] = useState("");
  const [source, setSource] = useState<"modelo" | "IA">("modelo");
  const [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Confirmation | null>(null);
  useEffect(() => {
    try {
      const ps = read<Product>("criarte-vendas-v1-products");
      setProducts(ps);
      setOffers(read<SavedOffer>("criarte-vendas-v1-offers"));
      setHistory(read<RecordMessage>(key));
      const p = ps.find((x) => x.id === seed?.productId);
      setB({ ...initialBrief, ...(p ? productBrief(p) : {}), ...seed });
      setReady(true);
    } catch {
      setError(true);
      setNotice("Não foi possível carregar os dados locais.");
    }
  }, [seed]);
  function change<K extends keyof Brief>(k: K, v: Brief[K]) {
    setB((old) => ({ ...old, [k]: v }));
    setNotice("");
  }
  function selectProduct(id: string) {
    const p = products.find((x) => x.id === id);
    setB((old) => ({
      ...old,
      ...(p
        ? productBrief(p)
        : { productId: "", offerId: "", product: "", benefits: "", terms: "", extra: "" }),
    }));
  }
  function selectOffer(id: string) {
    const o = offers.find((x) => x.id === id);
    if (!o) {
      setB((old) => ({ ...old, offerId: "" }));
      return;
    }
    const r = calculateOffer(o.draft);
    if (!r) {
      setError(true);
      setNotice("Esta oferta precisa ser revisada antes de divulgar.");
      return;
    }
    const p = products.find((x) => x.id === o.draft.main.id);
    setB((old) => ({
      ...old,
      ...(p ? productBrief(p) : { benefits: "", extra: "" }),
      type: contentTypes[2],
      offerId: id,
      productId: o.draft.main.id,
      product: o.draft.main.name,
      terms: offerMessage(o.draft, r),
    }));
  }
  function persist(next: RecordMessage[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setHistory(next);
      return true;
    } catch {
      setError(true);
      setNotice("Não foi possível salvar o histórico.");
      return false;
    }
  }
  function saveText(value: string, src: "modelo" | "IA", favorite = false) {
    if (!ready) return;
    const nextId = crypto.randomUUID();
    if (
      persist([
        {
          id: nextId,
          brief: { ...b },
          text: value,
          favorite,
          date: new Date().toISOString(),
          source: src,
        },
        ...history,
      ])
    )
      setId(nextId);
  }
  async function generate(action: MessageAction) {
    if (busy || (!b.product.trim() && !b.clientName)) return;
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      const nextVariant = action === "another" ? variant + 1 : variant;
      const request = { brief: { ...b }, action, previous: text, variant: nextVariant };
      const activeProvider =
        provider ?? (useAI ? createAICopyProvider((data) => requestAI({ data })) : undefined);
      const value = activeProvider ? await activeProvider(request) : localCopy(request);
      if (!value.trim()) throw Error("Resposta vazia");
      const src = activeProvider ? "IA" : "modelo";
      setText(value);
      setSource(src);
      setVariant(nextVariant);
      setId("");
      saveText(value, src);
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "Não foi possível gerar a mensagem.");
    } finally {
      setBusy(false);
    }
  }
  function favorite() {
    if (!text.trim() || !ready) return;
    const existing = history.find((x) => x.id === id);
    if (existing && existing.text === text) {
      if (persist(history.map((x) => (x.id === id ? { ...x, favorite: !x.favorite } : x)))) {
        setError(false);
        setNotice(existing.favorite ? "Removida dos favoritos." : "Mensagem salva nos favoritos!");
      }
    } else {
      saveText(text, source, true);
    }
  }
  const field = (
    k: "product" | "audience" | "goal" | "benefits" | "terms" | "extra",
    label: string,
    hint: string,
  ) => (
    <label className="block text-sm font-medium">
      {label}
      <textarea
        rows={k === "product" ? 1 : 2}
        className={input}
        placeholder={hint}
        value={b[k]}
        onChange={(e) => change(k, e.target.value)}
      />
    </label>
  );
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <AppNotice
        message={
          provider || useAI
            ? "Modo IA: sujeito à autorização e aos limites da sua conta."
            : "Modo de modelos automáticos editáveis, sem consumo de IA."
        }
      />
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          1. Personalize sua mensagem
        </h2>
        {!provider && (
          <label className="block text-sm font-medium">
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[#895A68]"
              checked={useAI}
              disabled={busy}
              onChange={(e) => setUseAI(e.target.checked)}
            />{" "}
            Usar inteligência artificial (aguarda autorização)
          </label>
        )}
        {b.clientName && <p className="text-sm">Cliente: {b.clientName}</p>}
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm">
            Tipo de conteúdo
            <select
              className={input}
              value={b.type}
              onChange={(e) => change("type", e.target.value as Brief["type"])}
            >
              {contentTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Produto cadastrado
            <select
              className={input}
              value={b.productId}
              onChange={(e) => selectProduct(e.target.value)}
            >
              <option value="">Informar manualmente</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Oferta cadastrada (opcional)
            <select
              className={input}
              value={b.offerId}
              onChange={(e) => selectOffer(e.target.value)}
            >
              <option value="">Nenhuma oferta</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.draft.main.name} — {o.draft.type}
                </option>
              ))}
            </select>
          </label>
          {field("product", "Produto", "Ex.: agenda personalizada")}
          {field("audience", "Público-alvo", "Ex.: professoras")}
          {field("goal", "Objetivo da mensagem", "Ex.: receber encomendas")}
          {field("benefits", "Diferenciais do produto", "Ex.: capa personalizada com nome")}
          {field(
            "terms",
            "Condições comerciais",
            "Preço, prazo, pagamento e disponibilidade reais",
          )}
          {field("extra", "Informações adicionais", "Detalhes da conversa ou da cliente")}
          <label className="block text-sm">
            Tom de comunicação
            <select
              className={input}
              value={b.tone}
              onChange={(e) => change("tone", e.target.value as Brief["tone"])}
            >
              {tones.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </fieldset>
        <button
          className={primary}
          disabled={busy || (!b.product.trim() && !b.clientName)}
          onClick={() => generate("generate")}
        >
          {busy ? "Gerando…" : "Gerar mensagem"}
        </button>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">2. Sua mensagem</h2>
        <p className="text-xs">
          {source === "IA" ? "Gerada com IA" : "Modelo automático, sem IA"} — revise antes de
          enviar.
        </p>
        <textarea
          aria-label="Mensagem editável"
          className={input + " min-h-64"}
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <button
            className={primary}
            disabled={!text.trim() || busy}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setError(false);
                setNotice("Mensagem copiada!");
              } catch {
                setError(true);
                setNotice("Não foi possível copiar automaticamente. Selecione e copie o texto.");
              }
            }}
          >
            Copiar texto
          </button>
          <button
            className={secondary}
            disabled={!text.trim() || busy}
            onClick={() => generate("another")}
          >
            Gerar outra versão
          </button>
          <button
            className={secondary}
            disabled={!text.trim() || busy}
            onClick={() => generate("shorten")}
          >
            Encurtar mensagem
          </button>
          <button
            className={secondary}
            disabled={!text.trim() || busy}
            onClick={() => generate("persuasive")}
          >
            Tornar mais persuasiva
          </button>
          <button
            className={secondary}
            disabled={!text.trim() || busy || !ready}
            onClick={favorite}
          >
            {history.find((x) => x.id === id)?.favorite
              ? "Remover dos favoritos"
              : "Salvar nos favoritos"}
          </button>
          <button
            className={secondary}
            disabled={!text.trim() || busy || !ready}
            onClick={() => saveText(text, source)}
          >
            Salvar edição no histórico
          </button>
          {onBack && (
            <button className={secondary} onClick={onBack}>
              Voltar
            </button>
          )}
        </div>
        <AppNotice message={notice} error={error} />
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          3. Histórico e favoritos
        </h2>
        <div className="flex gap-2">
          <button className={favorites ? secondary : primary} onClick={() => setFavorites(false)}>
            Histórico
          </button>
          <button className={favorites ? primary : secondary} onClick={() => setFavorites(true)}>
            Favoritos
          </button>
        </div>
        {history
          .filter((x) => !favorites || x.favorite)
          .map((x) => (
            <article key={x.id} className="space-y-2 border-b border-[#F5DFE5] pb-3">
              <p className="font-medium">
                {x.brief.product} — {x.brief.type}
              </p>
              <p className="text-xs">
                {new Date(x.date).toLocaleDateString("pt-BR")} · {x.source}
              </p>
              <p className="line-clamp-2 text-sm">{x.text}</p>
              <div className="flex gap-2">
                <button
                  className={secondary}
                  disabled={busy}
                  onClick={() => {
                    setB(x.brief);
                    setText(x.text);
                    setSource(x.source);
                    setId(x.id);
                  }}
                >
                  Abrir
                </button>
                <button
                  className={secondary}
                  disabled={busy}
                  onClick={() =>
                    setPending({
                      title: "Excluir mensagem?",
                      message: "A mensagem será removida do histórico e dos favoritos.",
                      action: () => {
                        if (persist(history.filter((y) => y.id !== x.id)) && id === x.id) setId("");
                      },
                    })
                  }
                >
                  Excluir
                </button>
              </div>
            </article>
          ))}
        {!history.filter((x) => !favorites || x.favorite).length && (
          <p className="text-sm">
            {favorites && history.length
              ? "Você ainda não marcou nenhuma mensagem como favorita. Toque em “Salvar nos favoritos” numa mensagem para vê-la aqui."
              : "Nenhuma mensagem salva."}
          </p>
        )}
        <p className="text-xs">Histórico salvo neste navegador.</p>
      </section>
      <AppConfirm pending={pending} onClose={() => setPending(null)} />
    </div>
  );
}
