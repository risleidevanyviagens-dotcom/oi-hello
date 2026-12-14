import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AppConfirm, AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";

import {
  classifications,
  normalizeClient,
  opportunities,
  addPurchase,
} from "../lib/client-opportunities";
import type { MessageSeed } from "../lib/messages";
type Entry = Record<string, string>;
type Field = { key: string; label: string; type?: string; options?: string[]; required?: boolean };
const statuses = classifications;
const availability = ["Pronta entrega", "Sob encomenda", "Indisponível"];
const productFields: Field[] = [
  { key: "name", label: "Nome do produto", required: true },
  { key: "category", label: "Categoria" },
  { key: "description", label: "Descrição", type: "textarea" },
  { key: "cost", label: "Custo de produção (R$) — opcional", type: "number" },
  { key: "price", label: "Preço de venda (R$) — opcional", type: "number" },
  { key: "stock", label: "Quantidade em estoque", type: "integer" },
  { key: "status", label: "Disponibilidade", options: availability },
  { key: "deadline", label: "Prazo de produção" },
  { key: "notes", label: "Observações", type: "textarea" },
];
const clientFields: Field[] = [
  { key: "name", label: "Nome da cliente", required: true },
  { key: "phone", label: "WhatsApp com DDD", type: "tel" },
  { key: "instagram", label: "Instagram (opcional)" },
  { key: "birthday", label: "Aniversário (opcional)", type: "date" },
  { key: "purchased", label: "Produtos comprados" },
  { key: "interest", label: "Produtos de interesse" },
  { key: "lastPurchase", label: "Última compra", type: "date" },
  { key: "lastContact", label: "Último contato", type: "date" },
  { key: "total", label: "Valor das compras (R$)", type: "number" },
  { key: "status", label: "Classificação", options: statuses },
  { key: "nextContact", label: "Próximo contato", type: "date" },
  { key: "notes", label: "Observações", type: "textarea" },
];
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const primary =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const secondary =
  "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
const money = (n: string) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function historyOf(e: Entry): { date: string; kind: string; detail: string }[] {
  try {
    return JSON.parse(e.history || "[]");
  } catch {
    return [];
  }
}
export function Registry({
  kind,
  onPrice,
  onMessage,
  onClientMessage,
}: {
  onClientMessage?: (seed: MessageSeed) => void;
  onMessage?: (productId: string) => void;
  kind: "products" | "clients";
  onPrice: (productId: string) => void;
}) {
  const products = kind === "products";
  const fields = products ? productFields : clientFields;
  const key = "criarte-vendas-v1-" + kind;
  const [rows, setRows] = useState<Entry[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState<Confirmation | null>(null);
  const [draft, setDraft] = useState<Entry | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [historyId, setHistoryId] = useState("");
  const [event, setEvent] = useState("");
  const [purchaseValue, setPurchaseValue] = useState("");
  const [purchaseProducts, setPurchaseProducts] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [opportunity, setOpportunity] = useState("");
  const [eventKind, setEventKind] = useState("Contato");
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      const list: Entry[] = raw ? JSON.parse(raw) : [];
      setRows(products ? list : list.map(normalizeClient));
      setReady(true);
    } catch {
      setError("Não foi possível carregar os dados locais.");
    }
  }, [key, products]);
  function persist(next: Entry[]) {
    setSuccess("");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setRows(next);
      setError("");
      return true;
    } catch {
      setError("Não foi possível salvar. Verifique o espaço disponível no navegador.");
      return false;
    }
  }
  function fresh() {
    setDraft({ id: "", status: products ? availability[0] : statuses[0] });
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || !draft.name?.trim()) return;
    const calculatePrice =
      products && (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "calculate";
    const entry = { ...draft, name: draft.name.trim(), id: draft.id || crypto.randomUUID() };
    const action = () => {
      if (persist(draft.id ? rows.map((r) => (r.id === draft.id ? entry : r)) : [...rows, entry])) {
        setDraft(null);
        setSuccess(
          products
            ? draft.id
              ? "Produto atualizado com sucesso!"
              : "Produto cadastrado com sucesso!"
            : draft.id
              ? "Cliente atualizada com sucesso!"
              : "Cliente cadastrada com sucesso!",
        );
        if (calculatePrice) onPrice(entry.id);
      }
    };
    if (draft.id)
      setPending({
        title: products ? "Deseja atualizar este produto?" : "Deseja atualizar esta cliente?",
        message: "As alterações do cadastro serão salvas.",
        action,
      });
    else action();
  }
  function photo(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 3 * 1024 * 1024) {
      setError("Escolha uma imagem de até 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDraft((d) => (d ? { ...d, photo: String(reader.result) } : d));
    reader.onerror = () => setError("Não foi possível ler a imagem.");
    reader.readAsDataURL(file);
  }
  function exportCsv() {
    const quote = (s: string) =>
      '"' + (/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
    const csv = [
      fields.map((f) => quote(f.label)).join(";"),
      ...rows.map((r) => fields.map((f) => quote(r[f.key] || "")).join(";")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "clientes-criarte.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  function phone(r: Entry) {
    const digits = (r.phone || "").replace(/\D/g, "");
    return digits.length === 10 || digits.length === 11 ? "55" + digits : digits;
  }

  const today = new Date();
  const date = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  const shown = rows.filter(
    (r) =>
      (products
        ? Object.values(r)
            .filter((v) => v !== r.photo)
            .join(" ")
        : r.name
      )
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()) &&
      (!filter || r.status === filter) &&
      (!opportunity || opportunities(r, date).includes(opportunity)),
  );
  const groups = [
    "Sem comprar há 90 dias ou mais",
    "Orçamento ou contato aguardando resposta",
    "Interesse em produto",
    "Aniversariante do mês",
    "Possível recompra",
    "Contato pendente",
  ];
  const due = rows.filter(
    (r) => r.status !== "Não deseja contato" && r.nextContact && r.nextContact <= date,
  );
  return (
    <div className="space-y-5">
      <p className="rounded-2xl bg-[#FDF3F6] p-4 text-sm">
        Dados salvos neste navegador. Sincronização entre dispositivos e contas privadas ainda
        dependem da configuração do banco de dados.
      </p>
      <AppNotice message={error} error />
      <AppNotice message={error ? "" : success} />
      <AppConfirm pending={pending} onClose={() => setPending(null)} />
      <div className="flex flex-wrap gap-2">
        <button disabled={!ready} className={primary} onClick={fresh}>
          {products ? "Novo produto" : "Nova cliente"}
        </button>
        {!products && (
          <button className={secondary} onClick={exportCsv}>
            Exportar CSV
          </button>
        )}
      </div>
      {!products && due.length > 0 && (
        <section className="cv-rise rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6">
          <h2 className="font-semibold">Contatos pendentes</h2>
          {due.map((r) => (
            <p key={r.id} className="mt-2 text-sm">
              {r.name} — {r.nextContact}
            </p>
          ))}
        </section>
      )}
      {!products && (
        <section className="space-y-3 cv-rise rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6">
          <h2 className="font-semibold">Oportunidades de vendas</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {groups.map((g) => (
              <button
                key={g}
                className={secondary + (opportunity === g ? " bg-[#F5DFE5]" : "")}
                onClick={() => setOpportunity(opportunity === g ? "" : g)}
              >
                {g} — {rows.filter((r) => opportunities(r, date).includes(g)).length}
              </button>
            ))}
          </div>
          {opportunity && (
            <button className={secondary} onClick={() => setOpportunity("")}>
              Mostrar todas
            </button>
          )}
        </section>
      )}
      {draft && (
        <form
          onSubmit={save}
          className="cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6"
        >
          <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
            {draft.id ? "Editar cadastro" : "Novo cadastro"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <label key={f.key} className="text-sm font-medium">
                {f.label}
                {f.options ? (
                  <select
                    className={input}
                    value={draft[f.key] || ""}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  >
                    {f.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea
                    className={input}
                    value={draft[f.key] || ""}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  />
                ) : (
                  <input
                    className={input}
                    required={f.required}
                    type={f.type === "integer" ? "number" : f.type || "text"}
                    min={f.type === "number" || f.type === "integer" ? 0 : undefined}
                    step={f.type === "integer" ? 1 : f.type === "number" ? 0.01 : undefined}
                    value={draft[f.key] || ""}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  />
                )}
              </label>
            ))}
          </div>
          {products && (
            <label className="block text-sm">
              Fotografia
              <input
                className={input}
                type="file"
                accept="image/*"
                onChange={(e) => photo(e.target.files?.[0])}
              />
              {draft.photo && (
                <>
                  <img
                    src={draft.photo}
                    alt="Prévia do produto"
                    className="mt-3 h-32 rounded-xl object-contain"
                  />
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => setDraft({ ...draft, photo: "" })}
                  >
                    Remover foto
                  </button>
                </>
              )}
            </label>
          )}
          {products && (
            <p className="text-xs">
              Você pode informar custo e preço manualmente ou deixar em branco e calcular depois. Ao
              calcular agora, o cadastro será salvo primeiro.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={primary} type="submit">
              Salvar
            </button>
            {products && (
              <button className={secondary} type="submit" value="calculate">
                Calcular preço de venda
              </button>
            )}
            <button className={secondary} type="button" onClick={() => setDraft(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          aria-label="Pesquisar"
          placeholder={products ? "Pesquisar produtos" : "Pesquisar clientes"}
          className={input}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filtrar classificação"
          className={input}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todos</option>
          {(products ? availability : statuses).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <p className="text-sm">
        {shown.length} de {rows.length} cadastros
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((r) => (
          <article
            key={r.id}
            className="space-y-3 cv-rise rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6"
          >
            {products && r.photo && (
              <img src={r.photo} alt={r.name} className="h-40 w-full rounded-xl object-contain" />
            )}
            <h2 className="text-lg font-semibold">{r.name}</h2>
            <span className="inline-block rounded-full bg-[#F5DFE5] px-3 py-1 text-xs">
              {r.status}
            </span>
            {products ? (
              <>
                <p className="text-sm">
                  {r.category} · Estoque: {r.stock || "0"}
                </p>
                <p className="font-semibold">
                  {r.price == null || r.price === "" ? "Preço não definido" : money(r.price)}
                </p>
                <p className="text-sm">
                  Custo: {r.cost == null || r.cost === "" ? "Não definido" : money(r.cost)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm">{r.phone || "Sem telefone"}</p>
                <p className="text-sm">Interesse: {r.interest || "Não informado"}</p>
                <p className="text-sm">Compras: {money(r.total)}</p>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button className={secondary} onClick={() => setDraft({ ...r })}>
                Editar
              </button>
              {products && (
                <>
                  <button
                    className={secondary}
                    onClick={() => setDraft({ ...r, id: "", name: r.name + " (cópia)" })}
                  >
                    Duplicar
                  </button>
                  <button className={secondary} onClick={() => onPrice(r.id)}>
                    Calcular preço de venda
                  </button>
                  {onMessage && (
                    <button className={secondary} onClick={() => onMessage(r.id)}>
                      Criar mensagem de divulgação
                    </button>
                  )}
                </>
              )}
              <button
                className={secondary}
                onClick={() => {
                  setPending({
                    title: products
                      ? "Deseja excluir este produto?"
                      : "Deseja excluir esta cliente?",
                    message:
                      "O cadastro de " +
                      r.name +
                      " será excluído. Esta ação não pode ser desfeita.",
                    action: () => {
                      if (persist(rows.filter((x) => x.id !== r.id)))
                        setSuccess(
                          products
                            ? "Produto excluído com sucesso!"
                            : "Cliente excluída com sucesso!",
                        );
                    },
                  });
                }}
              >
                Excluir
              </button>
              {!products && (
                <button
                  className={secondary}
                  onClick={() => {
                    setHistoryId(historyId === r.id ? "" : r.id);
                    setEvent("");
                    setPurchaseValue("");
                    setPurchaseProducts("");
                    setEventDate(date);
                    setMessage(
                      "Olá, " +
                        r.name +
                        "! Tudo bem? " +
                        (r.interest ? "Gostaria de conversar sobre " + r.interest + ". " : "") +
                        "Posso te ajudar com alguma encomenda?",
                    );
                  }}
                >
                  Histórico e contato
                </button>
              )}
            </div>
            {!products && r.status !== "Não deseja contato" && (
              <div className="flex flex-wrap gap-2">
                <button
                  className={secondary}
                  disabled={phone(r).length < 12 || phone(r).length > 13}
                  onClick={() =>
                    window.open("https://wa.me/" + phone(r), "_blank", "noopener,noreferrer")
                  }
                >
                  Abrir WhatsApp
                </button>
                {onClientMessage &&
                  (
                    [
                      ["Criar mensagem personalizada", "Mensagem para WhatsApp"],
                      ["Recuperar cliente antiga", "Recuperação de clientes antigas"],
                      ["Enviar oferta", "Divulgação de promoção"],
                      ["Acompanhar orçamento", "Acompanhamento de orçamento sem resposta"],
                      ["Criar pós-venda", "Pós-venda"],
                    ] as const
                  ).map(([label, type]) => (
                    <button
                      key={label}
                      className={secondary}
                      onClick={() =>
                        onClientMessage({
                          type,
                          product: r.interest || r.purchased || "",
                          clientName: r.name,
                          clientContext:
                            "Cliente: " +
                            r.name +
                            "; classificação: " +
                            r.status +
                            "; interesse: " +
                            (r.interest || "não informado") +
                            "; compras anteriores: " +
                            (r.purchased || "não informado"),
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
              </div>
            )}
            {!products && historyId === r.id && (
              <div className="space-y-3 border-t pt-3">
                <h3 className="font-semibold">Histórico</h3>
                {historyOf(r).map((h, i) => (
                  <p className="text-sm" key={i}>
                    {h.date} · {h.kind}: {h.detail}
                  </p>
                ))}
                <select
                  aria-label="Tipo de registro"
                  className={input}
                  value={eventKind}
                  onChange={(e) => setEventKind(e.target.value)}
                >
                  <option>Contato</option>
                  <option>Compra</option>
                </select>
                <label className="block text-sm">
                  Data do registro
                  <input
                    type="date"
                    className={input}
                    value={eventDate}
                    max={date}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </label>
                {eventKind === "Compra" && (
                  <>
                    <input
                      className={input}
                      placeholder="Produtos adquiridos"
                      value={purchaseProducts}
                      onChange={(e) => setPurchaseProducts(e.target.value)}
                    />
                    <input
                      className={input}
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="Valor da compra (R$)"
                      value={purchaseValue}
                      onChange={(e) => setPurchaseValue(e.target.value)}
                    />
                  </>
                )}
                <input
                  aria-label="Detalhes do registro"
                  className={input}
                  placeholder="Detalhes do registro"
                  value={event}
                  onChange={(e) => setEvent(e.target.value)}
                />
                <button
                  className={secondary}
                  disabled={
                    !eventDate ||
                    eventDate > date ||
                    (eventKind === "Compra"
                      ? !purchaseProducts.trim() || !(Number(purchaseValue) > 0)
                      : !event.trim())
                  }
                  onClick={() => {
                    try {
                      const next = rows.map((x) =>
                        x.id !== r.id
                          ? x
                          : eventKind === "Compra"
                            ? addPurchase(
                                x,
                                eventDate,
                                purchaseProducts,
                                Number(purchaseValue),
                                event,
                              )
                            : {
                                ...x,
                                history: JSON.stringify([
                                  ...historyOf(x),
                                  { date: eventDate, kind: "Contato", detail: event.trim() },
                                ]),
                                lastContact: [x.lastContact || "", eventDate].sort().pop()!,
                              },
                      );
                      if (persist(next)) {
                        setEvent("");
                        setPurchaseValue("");
                        setPurchaseProducts("");
                        setSuccess("Registro salvo com sucesso!");
                      }
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Não foi possível registrar.");
                    }
                  }}
                >
                  Registrar
                </button>
                {r.status !== "Não deseja contato" && (
                  <>
                    <label className="block text-sm">
                      Sugestão de mensagem (modelo local, sem IA)
                      <textarea
                        className={input}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </label>
                    <button
                      className={primary}
                      disabled={phone(r).length < 12 || phone(r).length > 13}
                      onClick={() =>
                        window.open(
                          "https://wa.me/" + phone(r) + "?text=" + encodeURIComponent(message),
                          "_blank",
                          "noopener,noreferrer",
                        )
                      }
                    >
                      Abrir WhatsApp
                    </button>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      {ready && !shown.length && (
        <p className="cv-rise rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6 text-base leading-relaxed text-[#75535e]">
          {rows.length === 0
            ? products
              ? "Você ainda não cadastrou nenhum produto. Toque em “Novo produto” para começar."
              : "Você ainda não cadastrou nenhuma cliente. Toque em “Nova cliente” para começar."
            : "Nenhum cadastro encontrado para essa busca. Tente outra palavra ou limpe o filtro."}
        </p>
      )}
    </div>
  );
}
