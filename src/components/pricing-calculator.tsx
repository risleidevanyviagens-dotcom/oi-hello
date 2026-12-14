import { useEffect, useState } from "react";
import { AppConfirm, AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { calculate, initialPricing } from "../lib/pricing";
import type { Pricing } from "../lib/pricing";
type Product = Record<string, string>;
const productKey = "criarte-vendas-v1-products";
const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const primary =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const secondary =
  "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
const panel =
  "cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6";
function readProducts(): Product[] {
  const data = JSON.parse(localStorage.getItem(productKey) || "[]");
  if (!Array.isArray(data)) throw Error("Dados inválidos");
  return data;
}
function savedPricing(item?: Product): Pricing {
  if (item?.pricing) {
    try {
      const raw = JSON.parse(item.pricing);
      if (typeof raw.hours === "string" && typeof raw.minutes === "string") {
        const total = Number(raw.hours) * 60 + Number(raw.minutes);
        raw.minutes = raw.hours === "" && raw.minutes === "" ? "" : String(total);
      }
      if (
        typeof raw.materials === "string" &&
        Object.keys(initialPricing).every((k) => typeof raw[k] === "string")
      )
        return Object.fromEntries(Object.keys(initialPricing).map((k) => [k, raw[k]])) as Pricing;
    } catch {
      /* use empty form */
    }
  }
  return { ...initialPricing };
}
function NumberField({
  label,
  hint,
  value,
  onChange,
  integer,
  max,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  integer?: boolean;
  max?: number;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className={input}
        type="number"
        inputMode={integer ? "numeric" : "decimal"}
        min="0"
        max={max}
        step={integer ? 1 : "any"}
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="mt-1 block text-xs font-normal text-[#75535e]">{hint}</span>
    </label>
  );
}
export function PricingCalculator({
  initialProduct,
  onOffer,
  onReturn,
}: {
  initialProduct: string;
  onReturn?: () => void;
  onOffer: (data: {
    productId?: string;
    name: string;
    cost: number;
    price: number;
    fees: number;
  }) => void;
}) {
  const [p, setP] = useState<Pricing>(initialPricing);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<Confirmation | null>(null);
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const items = readProducts();
      setProducts(items);
      const item = items.find((x) => x.id === initialProduct);
      setProductId(item?.id || "");
      setP(savedPricing(item));
      setReady(true);
    } catch {
      setNotice("Não foi possível carregar os produtos.");
    }
  }, [initialProduct]);
  const result = calculate(p);
  const selected = products.find((x) => x.id === productId);
  function change(k: keyof Pricing, v: string) {
    setSaved(false);
    setP((old) => ({ ...old, [k]: v }));
    setNotice("");
  }
  function select(id: string) {
    setSaved(false);
    setProductId(id);
    const item = products.find((x) => x.id === id);
    if (item?.pricing) {
      const saved = savedPricing(item);
      if (saved.materials !== "") setP(saved);
    }
    setNotice("");
  }
  function clear() {
    setSaved(false);
    setP({ ...initialPricing });
    setProductId("");
    setNotice("");
  }
  function save() {
    if (!result || !ready || !productId) return;
    try {
      const latest = readProducts();
      if (!latest.some((x) => x.id === productId)) {
        setNotice("Produto não encontrado. Selecione outro produto.");
        return;
      }
      const updated = latest.map((x) =>
        x.id === productId
          ? {
              ...x,
              cost: result.cost.toFixed(2),
              price: result.price.toFixed(2),
              pricing: JSON.stringify(p),
            }
          : x,
      );
      localStorage.setItem(productKey, JSON.stringify(updated));
      setProducts(updated);
      setSaved(true);
      setNotice("Produto atualizado com sucesso!");
    } catch {
      setNotice("Não foi possível salvar. Verifique o armazenamento do navegador.");
    }
  }
  const field = (
    key: keyof Pricing,
    label: string,
    hint: string,
    integer = false,
    max?: number,
  ) => (
    <NumberField
      key={key}
      label={label}
      hint={hint}
      value={p[key]}
      onChange={(v) => change(key, v)}
      integer={integer}
      max={max}
    />
  );
  const started = Object.values(p).some((v) => v !== "");
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          1. Custos de produção
        </h2>
        <p className="text-sm text-[#75535e]">Informe os gastos para produzir uma unidade.</p>
        {field(
          "materials",
          "Custo total dos materiais (R$)",
          "Some tudo que utilizou: papel, papelão, impressão, cola, wire-o e embalagem. Ex.: R$ 15,00.",
        )}
        {field(
          "minutes",
          "Tempo de produção (minutos)",
          "Informe o tempo total de produção em minutos. Ex.: 1 hora = 60 minutos.",
          true,
        )}
        {field(
          "hourly",
          "Valor da hora de trabalho (R$)",
          "Quanto deseja receber por hora trabalhada? Ex.: R$ 20,00.",
        )}
        {field(
          "indirect",
          "Despesas indiretas por produto (opcional)",
          "Parcela de despesas do ateliê atribuída a uma unidade. Ex.: R$ 2,00.",
        )}
        {field(
          "other",
          "Outros custos (opcional)",
          "Gastos extras que ainda não foram incluídos. Ex.: R$ 1,00.",
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">2. Precificação</h2>
        {field(
          "margin",
          "Margem de lucro desejada (%)",
          "Parte do preço de venda que deseja ter como lucro. Ex.: 30%.",
        )}
        {field(
          "fees",
          "Taxas de venda (%) — opcional",
          "Some as taxas percentuais de cartão ou plataforma. Ex.: 5%. Se não houver, deixe vazio.",
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          3. Resultado automático
        </h2>
        {result ? (
          <div className="space-y-3" aria-live="polite">
            {[
              ["Custo dos materiais", money(result.materials)],
              ["Custo da mão de obra", money(result.labor)],
              ["Total das despesas adicionais", money(result.additional)],
              ["Custo total de produção", money(result.cost)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-3 border-b border-[#F5DFE5] pb-2 text-sm"
              >
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
            <div className="rounded-[1.75rem] border border-[#F5DFE5] bg-gradient-to-br from-[#FDF3F6] to-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)]">
              <p className="text-sm">Preço de venda sugerido</p>
              <p className="text-3xl font-semibold text-[#895A68]">{money(result.price)}</p>
            </div>
            <div className="flex justify-between gap-3">
              <span>Lucro por produto</span>
              <strong>{money(result.profit)}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span>Margem de lucro efetiva</span>
              <strong>{result.margin.toFixed(2).replace(".", ",")}%</strong>
            </div>
            <p className="text-xs text-[#75535e]">
              O lucro já desconta os custos e as taxas de venda informadas.
            </p>
          </div>
        ) : (
          <p role="status" className="text-sm text-[#75535e]">
            {started
              ? "Informe materiais e margem, um custo total positivo e valores não negativos. Informe o tempo total em minutos inteiros; informe o valor da hora se houver tempo de produção. Margem e taxas devem somar menos de 100%."
              : "Preencha os campos acima para visualizar o resultado."}
          </p>
        )}
        <button className={secondary} onClick={clear}>
          Limpar campos
        </button>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          4. Salvar no produto
        </h2>
        <label className="block text-sm">
          Produto cadastrado
          <select className={input} value={productId} onChange={(e) => select(e.target.value)}>
            <option value="">Selecione um produto</option>
            {products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <p className="text-xs">
            Custo cadastrado:{" "}
            {selected.cost == null || selected.cost === ""
              ? "Não definido"
              : money(Number(selected.cost))}{" "}
            · Preço atual:{" "}
            {selected.price == null || selected.price === ""
              ? "Não definido"
              : money(Number(selected.price))}
          </p>
        )}
        {!products.length && (
          <p className="text-sm">
            Você ainda não cadastrou nenhum produto. Cadastre um produto em “Meus Produtos” para
            salvar o cálculo aqui.
          </p>
        )}
        <p className="text-xs text-[#75535e]">
          Ao abrir um produto com cálculo salvo, você poderá alterar os valores e recalcular
          automaticamente. Os dados ficam neste navegador.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className={primary}
            disabled={!result || !ready || !productId}
            onClick={() =>
              setPending({
                title: "Deseja atualizar este produto?",
                message: "O custo de produção e o preço de venda serão atualizados.",
                action: save,
              })
            }
          >
            Salvar custo e preço
          </button>
          <button
            className={secondary}
            disabled={!result}
            onClick={() => {
              if (result)
                onOffer({
                  productId: selected?.id,
                  name: selected?.name || "",
                  cost: result.cost,
                  price: result.price,
                  fees: Number(p.fees),
                });
            }}
          >
            Enviar para Criar Ofertas
          </button>
        </div>
        {saved && onReturn && (
          <button className={secondary} onClick={onReturn}>
            Voltar para Meus Produtos
          </button>
        )}
        <AppNotice message={notice} error={notice !== "Produto atualizado com sucesso!"} />
        <AppConfirm pending={pending} onClose={() => setPending(null)} />
      </section>
    </div>
  );
}
