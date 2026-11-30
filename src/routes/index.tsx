import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Registry } from "../components/registry";
import { Home, Package, Users, CalendarDays, UserRound, Sparkles, Camera, Tag, MessageCircle, Calculator, ArrowRight, ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/")({ component: Index, head: () => ({ meta: [{ title: "Criarte Vendas | Criarte com Propósito" }] }) });

const tools = [
  { title: "Preciso Vender Hoje", description: "Organize uma ação de vendas para hoje.", icon: Sparkles },
  { title: "Estúdio de Divulgação com IA", description: "Prepare imagens dos seus produtos.", icon: Camera },
  { title: "Criar Ofertas", description: "Planeje promoções lucrativas.", icon: Tag },
  { title: "Legendas e Mensagens", description: "Prepare textos para divulgar e atender.", icon: MessageCircle },
  { title: "Minhas Clientes", description: "Organize seus contatos e acompanhamentos.", icon: Users },
  { title: "Preço e Lucro", description: "Calcule o preço ideal dos seus produtos.", icon: Calculator },
  { title: "Calendário Anual de Vendas", description: "Planeje suas campanhas comerciais.", icon: CalendarDays },
  { title: "Meus Produtos", description: "Organize seu catálogo e estoque.", icon: Package },
  { title: "Minha Conta", description: "Gerencie seu perfil e assinatura.", icon: UserRound },
];
const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function Index() {
  const [page, setPage] = useState("Início");
  const [cost, setCost] = useState("");
  const [margin, setMargin] = useState("30");
  const [fees, setFees] = useState("0");
  const valid = cost.trim() !== "" && Number(cost) >= 0 && Number(margin) >= 0 && Number(fees) >= 0 && Number(margin) + Number(fees) < 100;
  const price = Number(cost) / (1 - (Number(margin) + Number(fees)) / 100);
  const nav = [{ title: "Início", label: "Início", icon: Home }, { title: "Meus Produtos", label: "Produtos", icon: Package }, { title: "Minhas Clientes", label: "Clientes", icon: Users }, { title: "Calendário Anual de Vendas", label: "Calendário", icon: CalendarDays }, { title: "Minha Conta", label: "Conta", icon: UserRound }];
  return (
    <div className="min-h-screen bg-[#FFF7F1] text-[#563944] pb-24">
      <header className="border-b border-[#F5DFE5] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <button onClick={() => setPage("Início")} className="text-left"><span className="block text-2xl font-semibold tracking-tight text-[#895A68]">Criarte Vendas</span><span className="text-xs text-[#895A68]">Criarte com Propósito</span></button>
          <button aria-label="Minha conta" onClick={() => setPage("Minha Conta")} className="rounded-full bg-[#F5DFE5] p-3"><UserRound size={22}/></button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        {page === "Início" ? <>
          <section className="mb-7"><p className="text-sm font-medium text-[#895A68]">Seu negócio, seu propósito</p><h1 className="mt-2 text-3xl font-semibold md:text-4xl">Menos tempo planejando.<br/>Mais tempo vendendo.</h1><p className="mt-3 text-[#75535e]">Tudo o que você precisa para organizar e divulgar seu trabalho artesanal.</p></section>
          <button onClick={() => setPage(tools[0].title)} className="mb-8 flex w-full items-center gap-4 rounded-3xl bg-[#895A68] p-6 text-left text-white shadow-sm"><Sparkles size={32} className="shrink-0"/><span className="flex-1"><span className="block text-xl font-semibold">Preciso Vender Hoje</span><span className="mt-1 block text-sm">Transforme sua meta em uma ação de vendas.</span></span><ArrowRight size={24}/></button>
          <h2 className="mb-4 text-xl font-semibold">Suas ferramentas</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{tools.slice(1).map(({title, description, icon: Icon}) => <button key={title} onClick={() => setPage(title)} className="flex items-start gap-4 rounded-2xl border border-[#F5DFE5] bg-white p-5 text-left shadow-sm transition hover:border-[#C68C9D]"><span className="rounded-xl bg-[#F5DFE5] p-3 text-[#895A68]"><Icon size={24}/></span><span><span className="block font-semibold">{title}</span><span className="mt-1 block text-sm text-[#75535e]">{description}</span></span></button>)}</div>
          <p className="mt-8 text-center text-sm text-[#895A68]">Evangelize com o que você cria. Lucre com o que ama. Viva seu propósito.</p>
        </> : <>
          <button onClick={() => setPage("Início")} className="mb-5 flex items-center gap-1 text-[#895A68]"><ChevronLeft size={20}/> Voltar ao início</button>
          <h1 className="mb-2 text-3xl font-semibold">{page}</h1><p className="mb-6 text-[#75535e]">{tools.find(t => t.title === page)?.description}</p>
          {page === "Meus Produtos" || page === "Minhas Clientes" ? <Registry key={page} kind={page === "Meus Produtos" ? "products" : "clients"} onPrice={value => {setCost(value);setPage("Preço e Lucro");}}/> : page === "Preço e Lucro" ? <section className="max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Simulação inicial de preço</h2>
            {[{label:"Custo total (R$)",value:cost,set:setCost},{label:"Margem desejada (%)",value:margin,set:setMargin},{label:"Taxas (%)",value:fees,set:setFees}].map(f => <label key={f.label} className="block text-sm font-medium">{f.label}<input type="number" min="0" step="0.01" value={f.value} onChange={e => f.set(e.target.value)} className="mt-1 block w-full rounded-xl border border-[#C68C9D] p-3"/></label>)}
            {valid ? <div className="rounded-xl bg-[#F5DFE5] p-4"><p>Preço mínimo: {money(Number(cost)/(1-Number(fees)/100))}</p><p className="mt-2 text-xl font-semibold">Preço sugerido: {money(price)}</p><p>Lucro estimado: {money(price*(1-Number(fees)/100)-Number(cost))}</p></div> : <p className="text-sm">Informe um custo válido. Margem e taxas devem somar menos de 100%.</p>}
            <p className="text-xs">Simulação inicial. O cadastro detalhado de materiais será implementado na próxima etapa.</p>
          </section> : <section className="rounded-2xl border border-[#F5DFE5] bg-white p-6"><h2 className="font-semibold">Ferramenta em desenvolvimento</h2><p className="mt-2 text-sm">Esta área faz parte da estrutura inicial. Seus recursos serão adicionados nas próximas etapas.</p></section>}
        </>}
      </main>
      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 border-t border-[#F5DFE5] bg-white"><div className="mx-auto grid max-w-2xl grid-cols-5">{nav.map(({title,label,icon:Icon}) => <button key={title} aria-current={page===title?"page":undefined} onClick={() => setPage(title)} className={"flex flex-col items-center gap-1 px-1 py-3 text-xs "+(page===title?"font-semibold text-[#895A68]":"text-[#75535e]")}><Icon size={22}/>{label}</button>)}</div></nav>
    </div>
  );
}
