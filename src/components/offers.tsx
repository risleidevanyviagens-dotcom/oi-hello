import { useEffect, useState } from "react";
import { requestAI } from "../lib/ai-api";
import { generateOfferAI } from "../lib/offers";
import { AppConfirm, AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { offerTypes, initialOffer, emptyItem, calculateOffer, brl } from "../lib/offers";
import type { OfferDraft, OfferItem, OfferSeed, OfferType } from "../lib/offers";
type Product = Record<string, string>;
type Saved = { id: string; draft: OfferDraft };
const key = "criarte-vendas-v1-offers";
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
function fromProduct(p: Product): OfferItem {
  return {
    id: p.id,
    name: p.name,
    photo: p.photo || "",
    price: p.price || "",
    cost: p.cost || "",
    qty: "1",
  };
}
function Field({
  label,
  value,
  change,
  type = "text",
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className={input}
        type={type}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Offers({
  seed,
  onMessage,
  initialProduct,
  campaign,
}: {
  campaign?: { name: string; date: string };
  initialProduct?: string;
  seed: OfferSeed | null;
  onMessage: (draft: OfferDraft, id: string) => void;
}) {
  const [d, setD] = useState<OfferDraft>(initialOffer);
  const [products, setProducts] = useState<Product[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [id, setId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiNotice, setAiNotice] = useState("");
  const [pending, setPending] = useState<Confirmation | null>(null);
  useEffect(() => {
    try {
      const items = read<Product>("criarte-vendas-v1-products");
      setProducts(items);
      setSaved(read<Saved>(key));
      if (seed) {
        const p = items.find((x) => x.id === seed.productId);
        setD({
          ...initialOffer,
          main: {
            ...(p ? fromProduct(p) : emptyItem),
            name: seed.name,
            price: seed.price.toFixed(2),
            cost: seed.cost.toFixed(2),
          },
          fees: String(seed.fees),
        });
      } else if (initialProduct) {
        const p = items.find((x) => x.id === initialProduct);
        if (p) {
          let fees = "";
          try {
            fees = JSON.parse(p.pricing || "{}").fees || "";
          } catch {
            /* optional */
          }
          setD({
            ...initialOffer,
            main: fromProduct(p),
            fees: String(fees),
            deadline: campaign?.date || "",
            conditions: campaign ? "Campanha: " + campaign.name : "",
          });
        }
      } else if (campaign)
        setD({
          ...initialOffer,
          deadline: campaign.date,
          conditions: "Campanha: " + campaign.name,
        });
      setReady(true);
    } catch {
      setError(true);
      setNotice("Não foi possível carregar os dados.");
    }
  }, [seed, initialProduct, campaign]);
  const combo = d.type === offerTypes[3],
    multi = d.type === offerTypes[4],
    gift = d.type === offerTypes[5];
  const result = calculateOffer(d);
  const valid =
    !!result &&
    !!d.main.name.trim() &&
    (!d.available || (Number.isInteger(Number(d.available)) && Number(d.available) > 0));
  function change<K extends keyof OfferDraft>(k: K, v: OfferDraft[K]) {
    setD((old) => ({ ...old, [k]: v }));
    setNotice("");
  }
  function item(k: "main" | "extra", f: keyof OfferItem, v: string) {
    setD((old) => ({ ...old, [k]: { ...old[k], [f]: v } }));
    setNotice("");
  }
  function select(k: "main" | "extra", v: string) {
    const p = products.find((x) => x.id === v);
    setD((old) => {
      let fees = old.fees;
      if (k === "main") {
        fees = "";
        try {
          const raw = JSON.parse(p?.pricing || "{}");
          if (typeof raw.fees === "string") fees = raw.fees;
        } catch {
          /* optional */
        }
      }
      return { ...old, [k]: p ? fromProduct(p) : { ...emptyItem }, fees };
    });
    setNotice("");
  }
  function persist(next: Saved[], message: string) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      setError(false);
      setNotice(message);
      return true;
    } catch {
      setError(true);
      setNotice("Não foi possível salvar. Verifique o armazenamento.");
      return false;
    }
  }
  function save() {
    if (!valid || !ready) return;
    const action = () => {
      const nextId = id || crypto.randomUUID();
      try {
        const latest = read<Saved>(key);
        const record = { id: nextId, draft: d };
        if (
          persist(
            latest.some((x) => x.id === nextId)
              ? latest.map((x) => (x.id === nextId ? record : x))
              : [record, ...latest],
            "Oferta salva com sucesso!",
          )
        )
          setId(nextId);
      } catch {
        setError(true);
        setNotice("Não foi possível carregar as ofertas salvas.");
      }
    };
    if (result && (result.profit === null || result.profit <= 0))
      setPending({
        title: "Deseja salvar esta oferta?",
        message:
          result.profit === null
            ? "O lucro não pode ser calculado sem todos os custos."
            : "Esta oferta não gera lucro.",
        action,
      });
    else action();
  }
  function itemFields(k: "main" | "extra", label: string) {
    const x = d[k];
    return (
      <div className="space-y-3">
        <label className="block text-sm font-medium">
          {label}
          <select className={input} value={x.id} onChange={(e) => select(k, e.target.value)}>
            <option value="">Informar manualmente</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {x.photo && (
          <img src={x.photo} alt={x.name} className="h-40 w-full rounded-xl object-contain" />
        )}
        <Field label="Nome" value={x.name} change={(v) => item(k, "name", v)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={
              k === "extra" && gift
                ? "Valor de venda do brinde (opcional)"
                : "Preço de venda unitário (R$)"
            }
            type="number"
            value={x.price}
            change={(v) => item(k, "price", v)}
          />
          <Field
            label="Custo de produção unitário (R$)"
            type="number"
            value={x.cost}
            change={(v) => item(k, "cost", v)}
          />
        </div>
        {(k === "extra" || multi) && (
          <Field
            label="Quantidade de unidades por oferta"
            type="number"
            value={x.qty}
            change={(v) => item(k, "qty", v)}
          />
        )}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          1. Produto e tipo de oferta
        </h2>
        <label className="block text-sm font-medium">
          Tipo de oferta
          <select
            className={input}
            value={d.type}
            onChange={(e) => change("type", e.target.value as OfferType)}
          >
            {offerTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {itemFields("main", "Produto principal")}
        {(combo || gift) && itemFields("extra", gift ? "Brinde" : "Segundo produto do combo")}
        {!gift && !multi && (
          <Field
            label={
              d.type === offerTypes[0]
                ? "Desconto (%)"
                : d.type === offerTypes[1]
                  ? "Desconto (R$)"
                  : "Preço promocional total (R$)"
            }
            type="number"
            value={d.amount}
            change={(v) => change("amount", v)}
          />
        )}
        {multi && (
          <Field
            label="Quantidade de unidades que a cliente paga"
            type="number"
            value={d.payQty}
            change={(v) => change("payQty", v)}
          />
        )}
        <Field
          label="Taxas de venda (%) — opcional"
          type="number"
          value={d.fees}
          change={(v) => change("fees", v)}
        />
        <p className="text-xs">
          Informe zero somente quando realmente não houver custo. No combo, o preço promocional é o
          valor do conjunto. As taxas incidem sobre o total da venda.
        </p>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          2. Resultado automático
        </h2>
        {result ? (
          <div className="space-y-3" aria-live="polite">
            {[
              ["Valor original", result.original],
              ["Valor promocional", result.promo],
              ["Economia da cliente", result.savings],
              ["Custo total dos produtos e brindes", result.cost],
              ["Lucro estimado após a promoção", result.profit],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="flex justify-between gap-3 border-b border-[#F5DFE5] pb-2 text-sm"
              >
                <span>{label}</span>
                <strong>{typeof value === "number" ? brl(value) : "Não informado"}</strong>
              </div>
            ))}
            <div className="flex justify-between">
              <span>Margem de lucro da oferta</span>
              <strong>
                {result.margin === null
                  ? "Não calculável"
                  : result.margin.toFixed(2).replace(".", ",") + "%"}
              </strong>
            </div>
            <AppNotice
              error
              message={
                result.profit === null
                  ? "Não é possível calcular o lucro corretamente: informe todos os custos."
                  : result.profit < 0
                    ? "Atenção: esta promoção gera prejuízo."
                    : result.profit === 0
                      ? "Atenção: esta promoção não gera lucro."
                      : ""
              }
            />
            {gift && result.original === null && (
              <p className="text-xs">
                Informe o valor de venda do brinde para calcular a economia da cliente.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm">
            Preencha preços e condições válidas. O desconto não pode ultrapassar o valor original;
            quantidades devem ser inteiras e positivas.
          </p>
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">3. Divulgação</h2>
        <Field
          label="Quantidade disponível (ofertas)"
          type="number"
          value={d.available}
          change={(v) => change("available", v)}
        />
        <Field
          label="Prazo da promoção"
          type="date"
          value={d.deadline}
          change={(v) => change("deadline", v)}
        />
        <label className="block text-sm">
          Condições da oferta
          <textarea
            className={input}
            value={d.conditions}
            onChange={(e) => change("conditions", e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={!valid || !ready} onClick={save}>
            Salvar oferta
          </button>
          <button
            className={secondary}
            disabled={!valid}
            onClick={() => {
              if (result) onMessage(d, id);
            }}
          >
            Criar mensagem de divulgação
          </button>
          <button
            className={secondary}
            onClick={() => {
              setD(initialOffer);
              setId("");
              setNotice("");
            }}
          >
            Nova oferta
          </button>
        </div>
        <AppNotice message={notice} error={error} />
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          Sugestões de divulgação com IA
        </h2>
        <p className="text-sm">
          A IA usa os valores calculados da oferta. A geração depende da autorização e dos limites
          da sua conta.
        </p>
        <button
          className={primary}
          disabled={!valid || !ready || aiBusy}
          onClick={async () => {
            setAiBusy(true);
            setAiNotice("");
            setAiText("");
            try {
              setAiText(await generateOfferAI(d, (data) => requestAI({ data })));
            } catch (cause) {
              setAiNotice(cause instanceof Error ? cause.message : "Não foi possível gerar.");
            } finally {
              setAiBusy(false);
            }
          }}
        >
          {aiBusy ? "Gerando sugestões..." : "Gerar sugestões com IA"}
        </button>
        <AppNotice message={aiNotice} error />
        {aiText && (
          <label className="block text-sm">
            Sugestão gerada para os dados enviados — revise antes de divulgar
            <textarea
              className={input + " min-h-72"}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
            />
          </label>
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">Ofertas salvas</h2>
        {!saved.length && (
          <p className="text-sm">
            Você ainda não salvou nenhuma oferta. Monte sua oferta acima e toque em “Salvar oferta”
            para vê-la aqui.
          </p>
        )}
        {saved.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-2 border-b pb-3">
            <span className="flex-1">
              {s.draft.main.name} — {s.draft.type}
            </span>
            <button
              className={secondary}
              onClick={() => {
                setD(s.draft);
                setId(s.id);
                setNotice("");
              }}
            >
              Editar
            </button>
            <button
              className={secondary}
              onClick={() =>
                setPending({
                  title: "Deseja excluir esta oferta?",
                  message: "A oferta será removida do histórico.",
                  action: () => {
                    try {
                      if (
                        persist(
                          read<Saved>(key).filter((x) => x.id !== s.id),
                          "Oferta excluída com sucesso!",
                        ) &&
                        id === s.id
                      ) {
                        setId("");
                        setD(initialOffer);
                      }
                    } catch {
                      setError(true);
                      setNotice("Não foi possível excluir.");
                    }
                  },
                })
              }
            >
              Excluir
            </button>
          </div>
        ))}
      </section>
      <AppConfirm pending={pending} onClose={() => setPending(null)} />
    </div>
  );
}
export function OfferMessageEditor({ message, onBack }: { message: string; onBack: () => void }) {
  const [value, setValue] = useState(message);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
        Mensagem de divulgação da oferta
      </h2>
      <p className="text-sm">Modelo automático editável, gerado com os dados da oferta.</p>
      <textarea
        aria-label="Mensagem de divulgação"
        className={input + " min-h-72"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <button
          className={primary}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setError(false);
              setNotice("Mensagem copiada!");
            } catch {
              setError(true);
              setNotice("Não foi possível copiar automaticamente. Selecione e copie o texto.");
            }
          }}
        >
          Copiar mensagem
        </button>
        <button className={secondary} onClick={onBack}>
          Voltar para ofertas
        </button>
      </div>
      <AppNotice message={notice} error={error} />
    </section>
  );
}
