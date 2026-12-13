import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PricingCalculator } from "../../components/pricing-calculator";
import { Offers } from "../../components/offers";
import { CommercialCalendar } from "../../components/commercial-calendar";
import type { Campaign } from "../../lib/commercial-calendar";
import { SalesToday } from "../../components/sales-today";
import { Studio } from "../../components/studio";
import { Messages } from "../../components/messages";
import type { MessageSeed } from "../../lib/messages";
import { calculateOffer, offerMessage } from "../../lib/offers";
import type { OfferSeed } from "../../lib/offers";
import { Account } from "../../components/account";
import { Registry } from "../../components/registry";
import {
  Home,
  Package,
  Users,
  CalendarDays,
  UserRound,
  Sparkles,
  Camera,
  Tag,
  MessageCircle,
  Calculator,
  ArrowRight,
  ChevronLeft,
  Heart,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/")({
  component: Index,
  head: () => ({ meta: [{ title: "Criarte Vendas | Criarte com Propósito" }] }),
});

const tools = [
  {
    title: "Preciso Vender Hoje",
    description: "Organize uma ação de vendas para hoje.",
    icon: Sparkles,
  },
  {
    title: "Estúdio de Divulgação",
    description: "Prepare imagens dos seus produtos.",
    icon: Camera,
  },
  { title: "Criar Ofertas", description: "Planeje promoções lucrativas.", icon: Tag },
  {
    title: "Legendas e Mensagens",
    description: "Prepare textos para divulgar e atender.",
    icon: MessageCircle,
  },
  {
    title: "Minhas Clientes",
    description: "Organize seus contatos e acompanhamentos.",
    icon: Users,
  },
  {
    title: "Preço e Lucro",
    description: "Calcule o preço ideal dos seus produtos.",
    icon: Calculator,
  },
  {
    title: "Calendário Anual de Vendas",
    description: "Planeje suas campanhas comerciais.",
    icon: CalendarDays,
  },
  { title: "Meus Produtos", description: "Organize seu catálogo e estoque.", icon: Package },
  { title: "Minha Conta", description: "Gerencie seu perfil e assinatura.", icon: UserRound },
];
function Index() {
  const [page, setPage] = useState("Início");
  const [productId, setProductId] = useState("");
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [shortcutProduct, setShortcutProduct] = useState("");
  const [offer, setOffer] = useState<OfferSeed | null>(null);
  const [message, setMessage] = useState<MessageSeed | null>(null);
  const [messageOrigin, setMessageOrigin] = useState("");
  const nav = [
    { title: "Início", label: "Início", icon: Home },
    { title: "Meus Produtos", label: "Produtos", icon: Package },
    { title: "Minhas Clientes", label: "Clientes", icon: Users },
    { title: "Calendário Anual de Vendas", label: "Calendário", icon: CalendarDays },
    { title: "Minha Conta", label: "Conta", icon: UserRound },
  ];
  return (
    <div className="min-h-screen text-[#563944] pb-28">
      <header className="sticky top-0 z-40 border-b border-[#F5DFE5]/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-5 sm:py-4">
          <button
            onClick={() => setPage("Início")}
            className="flex min-h-12 items-center gap-3 text-left"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#C68C9D] to-[#895A68] text-white shadow-[0_8px_16px_-8px_rgba(137,90,104,0.8)]">
              <Heart size={22} fill="currentColor" />
            </span>
            <span>
              <span className="block text-xl font-semibold tracking-tight text-[#895A68] sm:text-2xl">
                Criarte Vendas
              </span>
              <span className="block text-xs text-[#A06B7C]">Criarte com Propósito</span>
            </span>
          </button>
          <button
            aria-label="Minha conta"
            onClick={() => setPage("Minha Conta")}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5DFE5] text-[#895A68] transition hover:bg-[#EFD3DC] active:scale-95"
          >
            <UserRound size={22} />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-5 sm:py-8">
        {page === "Início" ? (
          <>
            <section className="relative mb-7 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -right-6 h-36 w-36 rounded-full bg-[#F5DFE5] blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-16 right-24 h-20 w-20 rounded-full bg-[#E9EEF0] blur-2xl"
              />
              <p className="relative inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold tracking-wide text-[#895A68] shadow-sm ring-1 ring-[#F5DFE5]">
                <Heart size={13} fill="currentColor" />
                Seu negócio, seu propósito
              </p>
              <h1 className="relative mt-4 text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
                Menos tempo planejando.
                <br />
                <span className="text-[#895A68]">Mais tempo vendendo.</span>
              </h1>
              <p className="relative mt-3 max-w-xl text-base text-[#75535e]">
                Tudo o que você precisa para organizar e divulgar seu trabalho artesanal.
              </p>
            </section>
            <button
              onClick={() => {
                setCampaign(null);
                setPage(tools[0].title);
              }}
              className="cv-rise mb-8 flex w-full items-center gap-4 rounded-[2rem] bg-gradient-to-br from-[#A06B7C] via-[#895A68] to-[#75535e] p-6 text-left text-white shadow-[0_20px_35px_-18px_rgba(137,90,104,0.75)] transition hover:brightness-[1.03] active:scale-[0.99] sm:p-7"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <Sparkles size={30} />
              </span>
              <span className="flex-1">
                <span className="block text-2xl font-semibold tracking-tight">
                  Preciso Vender Hoje
                </span>
                <span className="mt-1 block text-sm text-white/85">
                  Transforme sua meta em uma ação de vendas.
                </span>
              </span>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#895A68]">
                <ArrowRight size={22} />
              </span>
            </button>
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Suas ferramentas</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {tools.slice(1).map(({ title, description, icon: Icon }, index) => (
                <button
                  key={title}
                  onClick={() => {
                    setCampaign(null);
                    setShortcutProduct("");
                    if (title === "Preço e Lucro") setProductId("");
                    if (title === "Criar Ofertas") {
                      setOffer(null);
                      setMessage(null);
                    }
                    if (title === "Legendas e Mensagens") {
                      setMessage(null);
                      setMessageOrigin("");
                    }
                    setPage(title);
                  }}
                  style={{ animationDelay: `${index * 45}ms` }}
                  className="cv-rise flex min-h-36 flex-col items-start gap-3 rounded-3xl border border-[#F5DFE5] bg-white p-4 text-left shadow-[0_10px_25px_-18px_rgba(137,90,104,0.45)] transition hover:-translate-y-0.5 hover:border-[#E4C7D0] hover:shadow-[0_16px_30px_-18px_rgba(137,90,104,0.55)] active:scale-[0.98] sm:min-h-40 sm:p-5"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5DFE5] text-[#895A68]">
                    <Icon size={24} />
                  </span>
                  <span>
                    <span className="block leading-snug font-semibold">{title}</span>
                    <span className="mt-1 block text-[13px] leading-snug text-[#75535e]">
                      {description}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-[#895A68]">
              <Heart size={14} fill="currentColor" className="shrink-0" />
              Evangelize com o que você cria. Lucre com o que ama. Viva seu propósito.
            </p>
          </>
        ) : (
          <>
            <button
              onClick={() => setPage("Início")}
              className="mb-5 inline-flex min-h-11 items-center gap-1 rounded-full border border-[#F5DFE5] bg-white pr-4 pl-2 font-medium text-[#895A68] shadow-sm transition hover:border-[#E4C7D0] active:scale-[0.98]"
            >
              <ChevronLeft size={20} /> Voltar ao início
            </button>
            <div className="mb-6 flex items-start gap-3">
              {(() => {
                const ToolIcon = tools.find((t) => t.title === page)?.icon;
                return ToolIcon ? (
                  <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5DFE5] text-[#895A68]">
                    <ToolIcon size={24} />
                  </span>
                ) : null;
              })()}
              <div>
                <h1 className="text-3xl font-semibold tracking-tight">{page}</h1>
                <p className="mt-1 text-[#75535e]">
                  {tools.find((t) => t.title === page)?.description}
                </p>
              </div>
            </div>
            {page === "Meus Produtos" || page === "Minhas Clientes" ? (
              <Registry
                key={page}
                kind={page === "Meus Produtos" ? "products" : "clients"}
                onClientMessage={(seed) => {
                  setMessage(seed);
                  setMessageOrigin("Minhas Clientes");
                  setPage("Legendas e Mensagens");
                }}
                onMessage={(value) => {
                  setMessage({ productId: value });
                  setMessageOrigin("Meus Produtos");
                  setPage("Legendas e Mensagens");
                }}
                onPrice={(value) => {
                  setProductId(value);
                  setPage("Preço e Lucro");
                }}
              />
            ) : page === "Preço e Lucro" ? (
              <PricingCalculator
                initialProduct={productId}
                onReturn={() => {
                  setProductId("");
                  setPage("Meus Produtos");
                }}
                onOffer={(data) => {
                  setCampaign(null);
                  setOffer(data);
                  setMessage(null);
                  setPage("Criar Ofertas");
                }}
              />
            ) : page === "Criar Ofertas" ||
              (page === "Legendas e Mensagens" && messageOrigin === "Criar Ofertas") ? (
              <>
                <div hidden={page !== "Criar Ofertas"}>
                  <Offers
                    campaign={
                      campaign
                        ? { name: campaign.occasion.name, date: campaign.occasion.date }
                        : undefined
                    }
                    initialProduct={shortcutProduct}
                    seed={offer}
                    onMessage={(draft, id) => {
                      const result = calculateOffer(draft);
                      if (!result) return;
                      setMessage({
                        type: "Divulgação de promoção",
                        productId: draft.main.id,
                        offerId: id,
                        product: draft.main.name,
                        terms: offerMessage(draft, result),
                      });
                      setMessageOrigin("Criar Ofertas");
                      setPage("Legendas e Mensagens");
                    }}
                  />
                </div>
                {page === "Legendas e Mensagens" && (
                  <Messages seed={message} onBack={() => setPage("Criar Ofertas")} />
                )}
              </>
            ) : page === "Estúdio de Divulgação" ||
              (page === "Legendas e Mensagens" && messageOrigin === "Estúdio de Divulgação") ? (
              <>
                <div hidden={page !== "Estúdio de Divulgação"}>
                  <Studio
                    campaign={
                      campaign
                        ? { name: campaign.occasion.name, date: campaign.occasion.date }
                        : undefined
                    }
                    initialProduct={shortcutProduct}
                    onMessage={(seed) => {
                      setMessage(seed);
                      setMessageOrigin("Estúdio de Divulgação");
                      setPage("Legendas e Mensagens");
                    }}
                  />
                </div>
                {page === "Legendas e Mensagens" && (
                  <Messages seed={message} onBack={() => setPage("Estúdio de Divulgação")} />
                )}
              </>
            ) : page === "Legendas e Mensagens" ? (
              <Messages
                seed={message}
                onBack={messageOrigin ? () => setPage(messageOrigin) : undefined}
              />
            ) : page === "Calendário Anual de Vendas" ? (
              <CommercialCalendar
                onShortcut={(destination, c, id) => {
                  setCampaign(c);
                  setShortcutProduct(id);
                  setOffer(null);
                  if (destination === "Legendas e Mensagens") {
                    setMessage({
                      productId: id,
                      type: "Divulgação de produto",
                      goal: "Divulgar campanha de " + c.occasion.name,
                      extra: "Campanha de " + c.occasion.name,
                    });
                    setMessageOrigin("Calendário Anual de Vendas");
                  }
                  setPage(destination);
                }}
              />
            ) : page === "Preciso Vender Hoje" ? (
              <SalesToday
                campaign={
                  campaign
                    ? {
                        goal: campaign.goal,
                        date: campaign.occasion.date,
                        productIds: campaign.productIds,
                      }
                    : undefined
                }
                onShortcut={(destination, p, b) => {
                  setCampaign(null);
                  setShortcutProduct(p?.id || "");
                  setOffer(null);
                  if (destination === "Legendas e Mensagens") {
                    setMessage({
                      productId: p?.id || "",
                      type:
                        b?.channel === "Instagram"
                          ? "Legenda para Instagram"
                          : "Mensagem para WhatsApp",
                      goal: b?.need || "",
                      ...(p ? { product: p.name } : {}),
                    });
                    setMessageOrigin("Preciso Vender Hoje");
                  }
                  setPage(destination);
                }}
              />
            ) : page === "Minha Conta" ? (
              <Account />
            ) : (
              <section className="rounded-3xl border border-[#F5DFE5] bg-white p-6 shadow-[0_10px_25px_-18px_rgba(137,90,104,0.45)]">
                <h2 className="font-semibold">Ferramenta em desenvolvimento</h2>
                <p className="mt-2 text-sm">
                  Esta área faz parte da estrutura inicial. Seus recursos serão adicionados nas
                  próximas etapas.
                </p>
              </section>
            )}
          </>
        )}
      </main>
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F5DFE5] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_25px_-18px_rgba(137,90,104,0.45)] backdrop-blur"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 px-1">
          {nav.map(({ title, label, icon: Icon }) => (
            <button
              key={title}
              aria-current={page === title ? "page" : undefined}
              onClick={() => {
                setCampaign(null);
                setPage(title);
              }}
              className={
                "flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] transition active:scale-95 " +
                (page === title ? "font-semibold text-[#895A68]" : "text-[#75535e]")
              }
            >
              <span
                className={
                  "flex h-8 w-14 items-center justify-center rounded-full transition " +
                  (page === title ? "bg-[#F5DFE5]" : "")
                }
              >
                <Icon size={22} />
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
