import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AppConfirm,AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";

type Entry = Record<string, string>;
type Field = { key: string; label: string; type?: string; options?: string[]; required?: boolean };
const statuses = ["Nova cliente","Cliente antiga","Cliente frequente","Cliente inativa","Interessada","Aguardando resposta","Pediu orçamento","Aguardando pagamento","Compra realizada","Não deseja contato"];
const availability = ["Pronta entrega","Sob encomenda","Indisponível"];
const productFields: Field[] = [
 {key:"name",label:"Nome do produto",required:true},{key:"category",label:"Categoria"},{key:"description",label:"Descrição",type:"textarea"},
 {key:"cost",label:"Custo de produção (R$) — opcional",type:"number"},{key:"price",label:"Preço de venda (R$) — opcional",type:"number"},{key:"stock",label:"Quantidade em estoque",type:"integer"},
 {key:"status",label:"Disponibilidade",options:availability},{key:"deadline",label:"Prazo de produção"},{key:"notes",label:"Observações",type:"textarea"}
];
const clientFields: Field[] = [
 {key:"name",label:"Nome da cliente",required:true},{key:"phone",label:"WhatsApp com DDD",type:"tel"},{key:"birthday",label:"Aniversário",type:"date"},
 {key:"purchased",label:"Produtos comprados"},{key:"interest",label:"Produtos de interesse"},{key:"lastPurchase",label:"Última compra",type:"date"},
 {key:"lastContact",label:"Último contato",type:"date"},{key:"total",label:"Valor das compras (R$)",type:"number"},{key:"status",label:"Classificação",options:statuses},
 {key:"nextContact",label:"Próximo contato",type:"date"},{key:"notes",label:"Observações",type:"textarea"}
];
const input = "mt-1 w-full rounded-xl border border-[#C68C9D] bg-white p-3 text-sm";
const primary = "rounded-xl bg-[#895A68] px-4 py-3 font-medium text-white";
const secondary = "rounded-xl border border-[#C68C9D] px-3 py-2 text-sm";
const money = (n: string) => Number(n || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function historyOf(e: Entry): {date:string;kind:string;detail:string}[] { try {return JSON.parse(e.history || "[]");} catch {return [];} }
export function Registry({kind,onPrice,onMessage}:{onMessage?:(productId:string)=>void;kind:"products"|"clients";onPrice:(productId:string)=>void}) {
 const products = kind === "products";
 const fields = products ? productFields : clientFields;
 const key = "criarte-vendas-v1-"+kind;
 const [rows,setRows] = useState<Entry[]>([]);
 const [ready,setReady] = useState(false);
 const [error,setError] = useState("");
 const [success,setSuccess]=useState("");
 const [pending,setPending]=useState<Confirmation|null>(null);
 const [draft,setDraft] = useState<Entry|null>(null);
 const [query,setQuery] = useState("");
 const [filter,setFilter] = useState("");
 const [historyId,setHistoryId] = useState("");
 const [event,setEvent] = useState("");
 const [eventKind,setEventKind] = useState("Contato");
 const [message,setMessage] = useState("");
 useEffect(()=>{try {const raw=localStorage.getItem(key);setRows(raw?JSON.parse(raw):[]);setReady(true);}catch{setError("Não foi possível carregar os dados locais.");}},[key]);
 function persist(next:Entry[]) {setSuccess("");try{localStorage.setItem(key,JSON.stringify(next));setRows(next);setError("");return true;}catch{setError("Não foi possível salvar. Verifique o espaço disponível no navegador.");return false;}}
 function fresh(){setDraft({id:"",status:products?availability[0]:statuses[0]});}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!draft||!draft.name?.trim())return;const calculatePrice=products&&(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="calculate";const entry={...draft,name:draft.name.trim(),id:draft.id||crypto.randomUUID()};const action=()=>{if(persist(draft.id?rows.map(r=>r.id===draft.id?entry:r):[...rows,entry])){setDraft(null);setSuccess(products?(draft.id?"Produto atualizado com sucesso!":"Produto cadastrado com sucesso!"):(draft.id?"Cliente atualizada com sucesso!":"Cliente cadastrada com sucesso!"));if(calculatePrice)onPrice(entry.id);}};if(draft.id)setPending({title:products?"Deseja atualizar este produto?":"Deseja atualizar esta cliente?",message:"As alterações do cadastro serão salvas.",action});else action();}
 function photo(file?:File){if(!file)return;if(!file.type.startsWith("image/")||file.size>3*1024*1024){setError("Escolha uma imagem de até 3 MB.");return;}const reader=new FileReader();reader.onload=()=>setDraft(d=>d?{...d,photo:String(reader.result)}:d);reader.onerror=()=>setError("Não foi possível ler a imagem.");reader.readAsDataURL(file);}
 function exportCsv(){const quote=(s:string)=>'"'+( /^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';const csv=[fields.map(f=>quote(f.label)).join(";"),...rows.map(r=>fields.map(f=>quote(r[f.key]||"")).join(";"))].join("\r\n");const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="clientes-criarte.csv";a.click();URL.revokeObjectURL(url);}
 function phone(r:Entry){const digits=(r.phone||"").replace(/\D/g,"");return digits.length===10||digits.length===11?"55"+digits:digits;}
 const shown=rows.filter(r=>Object.values(r).filter(v=>v!==r.photo).join(" ").toLocaleLowerCase().includes(query.toLocaleLowerCase())&&(!filter||r.status===filter));
 const today=new Date();const date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const due=rows.filter(r=>r.status!=="Não deseja contato"&&r.nextContact&&r.nextContact<=date);
 return <div className="space-y-5">
 <p className="rounded-xl bg-[#F5DFE5] p-3 text-sm">Dados salvos neste navegador. Sincronização entre dispositivos e contas privadas ainda dependem da configuração do banco de dados.</p>
 <AppNotice message={error} error/><AppNotice message={error?"":success}/><AppConfirm pending={pending} onClose={()=>setPending(null)}/>
 <div className="flex flex-wrap gap-2"><button disabled={!ready} className={primary} onClick={fresh}>{products?"Novo produto":"Nova cliente"}</button>{!products&&<button className={secondary} onClick={exportCsv}>Exportar CSV</button>}</div>
 {!products&&due.length>0&&<section className="rounded-xl bg-white p-4"><h2 className="font-semibold">Contatos pendentes</h2>{due.map(r=><p key={r.id} className="mt-2 text-sm">{r.name} — {r.nextContact}</p>)}</section>}
 {draft&&<form onSubmit={save} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm"><h2 className="text-xl font-semibold">{draft.id?"Editar cadastro":"Novo cadastro"}</h2><div className="grid gap-4 sm:grid-cols-2">{fields.map(f=><label key={f.key} className="text-sm font-medium">{f.label}{f.options?<select className={input} value={draft[f.key]||""} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}>{f.options.map(o=><option key={o}>{o}</option>)}</select>:f.type==="textarea"?<textarea className={input} value={draft[f.key]||""} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}/>:<input className={input} required={f.required} type={f.type==="integer"?"number":f.type||"text"} min={f.type==="number"||f.type==="integer"?0:undefined} step={f.type==="integer"?1:f.type==="number"?0.01:undefined} value={draft[f.key]||""} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}/>}</label>)}</div>
 {products&&<label className="block text-sm">Fotografia<input className={input} type="file" accept="image/*" onChange={e=>photo(e.target.files?.[0])}/>{draft.photo&&<><img src={draft.photo} alt="Prévia do produto" className="mt-3 h-32 rounded-xl object-contain"/><button type="button" className={secondary} onClick={()=>setDraft({...draft,photo:""})}>Remover foto</button></>}</label>}
 {products&&<p className="text-xs">Você pode informar custo e preço manualmente ou deixar em branco e calcular depois. Ao calcular agora, o cadastro será salvo primeiro.</p>}
 <div className="flex flex-wrap gap-2"><button className={primary} type="submit">Salvar</button>{products&&<button className={secondary} type="submit" value="calculate">Calcular preço de venda</button>}<button className={secondary} type="button" onClick={()=>setDraft(null)}>Cancelar</button></div></form>}
 <div className="grid gap-3 sm:grid-cols-2"><input aria-label="Pesquisar" placeholder={products?"Pesquisar produtos":"Pesquisar clientes"} className={input} value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filtrar classificação" className={input} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos</option>{(products?availability:statuses).map(s=><option key={s}>{s}</option>)}</select></div>
 <p className="text-sm">{shown.length} de {rows.length} cadastros</p>
 <div className="grid gap-4 lg:grid-cols-2">{shown.map(r=><article key={r.id} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
 {products&&r.photo&&<img src={r.photo} alt={r.name} className="h-40 w-full rounded-xl object-contain"/>}
 <h2 className="text-lg font-semibold">{r.name}</h2><span className="inline-block rounded-full bg-[#F5DFE5] px-3 py-1 text-xs">{r.status}</span>
 {products?<><p className="text-sm">{r.category} · Estoque: {r.stock||"0"}</p><p className="font-semibold">{r.price==null||r.price===""?"Preço não definido":money(r.price)}</p><p className="text-sm">Custo: {r.cost==null||r.cost===""?"Não definido":money(r.cost)}</p></>:<><p className="text-sm">{r.phone||"Sem telefone"}</p><p className="text-sm">Interesse: {r.interest||"Não informado"}</p><p className="text-sm">Compras: {money(r.total)}</p></>}
 <div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>setDraft({...r})}>Editar</button>{products&&<><button className={secondary} onClick={()=>setDraft({...r,id:"",name:r.name+" (cópia)"})}>Duplicar</button><button className={secondary} onClick={()=>onPrice(r.id)}>Calcular preço de venda</button>{onMessage&&<button className={secondary} onClick={()=>onMessage(r.id)}>Criar mensagem de divulgação</button>}</>}<button className={secondary} onClick={()=>{setPending({title:products?"Deseja excluir este produto?":"Deseja excluir esta cliente?",message:"O cadastro de "+r.name+" será excluído. Esta ação não pode ser desfeita.",action:()=>{if(persist(rows.filter(x=>x.id!==r.id)))setSuccess(products?"Produto excluído com sucesso!":"Cliente excluída com sucesso!");}});}}>Excluir</button>
 {!products&&<button className={secondary} onClick={()=>{setHistoryId(historyId===r.id?"":r.id);setEvent("");setMessage("Olá, "+r.name+"! Tudo bem? "+(r.interest?"Gostaria de conversar sobre "+r.interest+". ":"")+"Posso te ajudar com alguma encomenda?");}}>Histórico e contato</button>}</div>
 {!products&&historyId===r.id&&<div className="space-y-3 border-t pt-3"><h3 className="font-semibold">Histórico</h3>{historyOf(r).map((h,i)=><p className="text-sm" key={i}>{h.date} · {h.kind}: {h.detail}</p>)}<select aria-label="Tipo de registro" className={input} value={eventKind} onChange={e=>setEventKind(e.target.value)}><option>Contato</option><option>Compra</option></select><input aria-label="Detalhes do registro" className={input} placeholder="Detalhes do registro" value={event} onChange={e=>setEvent(e.target.value)}/><button className={secondary} disabled={!event.trim()} onClick={()=>{if(persist(rows.map(x=>x.id===r.id?{...x,history:JSON.stringify([...historyOf(x),{date,kind:eventKind,detail:event.trim()}]),[eventKind==="Compra"?"lastPurchase":"lastContact"]:date}:x)))setEvent("");}}>Registrar</button>
 {r.status!=="Não deseja contato"&&<><label className="block text-sm">Sugestão de mensagem (modelo local, sem IA)<textarea className={input} value={message} onChange={e=>setMessage(e.target.value)}/></label><button className={primary} disabled={phone(r).length<12||phone(r).length>13} onClick={()=>window.open("https://wa.me/"+phone(r)+"?text="+encodeURIComponent(message),"_blank","noopener,noreferrer")}>Abrir WhatsApp</button></>}</div>}
 </article>)}</div>{ready&&!shown.length&&<p className="rounded-xl bg-white p-5 text-sm">Nenhum cadastro encontrado.</p>}
 </div>;
}
