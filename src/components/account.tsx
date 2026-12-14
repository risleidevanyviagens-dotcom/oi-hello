import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { UserRound, Store, Palette, CreditCard, Settings } from "lucide-react";
import { AppConfirm, AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndClear } from "../lib/cloud-sync";
import { emptyProfile, readProfile, saveProfile } from "../lib/profile";
import type { Profile } from "../lib/profile";
import { getAccountConsumption } from "../lib/account-consumption";
import { getAccountSubscription } from "../lib/account-subscription";
import {
  cancelSubscription,
  startSubscription,
  syncSubscription,
} from "../lib/commercial-checkout";
import { AdminPanel } from "./admin-panel";
const panel =
  "cv-rise space-y-5 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6";
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const button =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const outlineButton =
  "min-h-[52px] rounded-2xl border border-[#C68C9D] bg-white px-5 py-3 text-base font-semibold text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
const rowButton =
  "flex min-h-[52px] w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F5DFE5] bg-white px-4 py-3 text-left text-base text-[#563944] transition hover:bg-[#FDF3F6] active:scale-[0.99]";
const softButton =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-[#F5DFE5] px-4 py-2 text-sm font-semibold text-[#895A68] transition hover:bg-[#EFD3DC] active:scale-[0.98]";
function SectionTitle({ icon: Icon, children }: { icon: typeof UserRound; children: string }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-semibold text-[#563944]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F5DFE5] text-[#895A68]">
        <Icon size={20} />
      </span>
      {children}
    </h2>
  );
}
export function Account() {
  const [draft, setDraft] = useState<Profile>({ ...emptyProfile });
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [loadingImage, setLoadingImage] = useState(false);
  useEffect(() => {
    try {
      setDraft(readProfile(localStorage));
      setReady(true);
    } catch {
      setError(true);
      setNotice("Não foi possível ler o perfil salvo neste navegador.");
    }
  }, []);
  function change(key: keyof Profile, value: string) {
    setDraft((p) => ({ ...p, [key]: value }));
    setNotice("");
  }
  function save(e: FormEvent) {
    e.preventDefault();
    try {
      saveProfile(localStorage, draft);
      setError(false);
      setNotice("Perfil atualizado com sucesso!");
    } catch {
      setError(true);
      setNotice("Não foi possível salvar. Verifique o espaço disponível no navegador.");
    }
  }
  function upload(key: "photo" | "logo", file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
      setError(true);
      setNotice("Escolha uma imagem JPG, PNG ou WebP de até 1 MB.");
      return;
    }
    setLoadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      change(key, String(reader.result));
      setLoadingImage(false);
    };
    reader.onerror = () => {
      setLoadingImage(false);
      setError(true);
      setNotice("Não foi possível ler a imagem.");
    };
    reader.readAsDataURL(file);
  }
  function field(
    key: keyof Profile,
    label: string,
    placeholder = "",
    type = "text",
    multiline = false,
  ) {
    return (
      <label className="block text-sm font-medium text-[#563944]">
        <span>{label}</span>
        {multiline ? (
          <textarea
            className={input}
            rows={3}
            value={draft[key]}
            placeholder={placeholder}
            onChange={(e) => change(key, e.target.value)}
          />
        ) : (
          <input
            className={input}
            type={type}
            value={draft[key]}
            placeholder={placeholder}
            onChange={(e) => change(key, e.target.value)}
          />
        )}
      </label>
    );
  }
  function image(key: "photo" | "logo", label: string) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#563944]">{label}</p>
        <div className="flex flex-wrap items-center gap-3">
          {draft[key] ? (
            <img
              src={draft[key]}
              alt={label}
              className="h-20 w-20 rounded-2xl border border-[#F5DFE5] bg-white object-contain"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#F5DFE5] text-[#895A68]">
              <UserRound />
            </div>
          )}
          <label className="text-sm">
            <span className="block font-medium text-[#563944]">Selecionar imagem</span>
            <input
              className="mt-1.5 max-w-full text-sm text-[#75535e] file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-[#F5DFE5] file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-[#895A68]"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={loadingImage}
              onChange={(e) => {
                upload(key, e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {draft[key] && (
            <button type="button" className={softButton} onClick={() => change(key, "")}>
              Remover
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <p className="cv-rise rounded-[1.75rem] border border-[#F5DFE5] bg-gradient-to-br from-[#FDF3F6] to-white p-4 text-sm leading-relaxed text-[#75535e] shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-5">
        Seus dados ficam salvos na sua conta e aparecem em qualquer aparelho em que você entrar.
      </p>
      <AdminAccess />
      <form onSubmit={save} className="space-y-5">
        <section className={panel}>
          <SectionTitle icon={UserRound}>Dados pessoais</SectionTitle>
          {image("photo", "Foto de perfil")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", "Nome completo")}
            {field("email", "E-mail", "", "email")}
            {field("whatsapp", "WhatsApp", "(00) 00000-0000", "tel")}
          </div>
        </section>
        <section className={panel}>
          <SectionTitle icon={Store}>Perfil do negócio</SectionTitle>
          {image("logo", "Logotipo")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("business", "Nome do ateliê")}
            {field("segment", "Segmento de atuação", "Ex.: Encadernação")}
            {field(
              "products",
              "Tipos de produtos comercializados",
              "Ex.: Agendas, caixas",
              "text",
              true,
            )}
            {field(
              "audience",
              "Perfil do público-alvo",
              "Quem costuma comprar seus produtos?",
              "text",
              true,
            )}
            {field("instagram", "Instagram comercial", "@seuatelie")}
            {field("channels", "Principais canais de vendas", "Ex.: WhatsApp, Instagram")}
            {field("city", "Cidade")}
            {field("state", "Estado", "Ex.: SP")}
          </div>
        </section>
        <section className={panel}>
          <SectionTitle icon={Palette}>Personalização da comunicação</SectionTitle>
          <p className="text-sm leading-relaxed text-[#75535e]">
            Esses dados ficarão disponíveis para a futura integração com a inteligência artificial.
          </p>
          <label className="block text-sm font-medium text-[#563944]">
            <span>Tom de comunicação preferido</span>
            <select
              className={input}
              value={draft.tone}
              onChange={(e) => change("tone", e.target.value)}
            >
              {[
                "",
                "Acolhedor",
                "Profissional",
                "Descontraído",
                "Objetivo",
                "Inspirador",
                "Delicado",
              ].map((t) => (
                <option key={t} value={t}>
                  {t || "Selecione"}
                </option>
              ))}
            </select>
          </label>
          {field("colors", "Cores da identidade visual", "Ex.: Rosê, bege, #F5DFE5")}
          {field("differences", "Principais diferenciais do negócio", "", "text", true)}
          {field(
            "preferences",
            "Preferências de divulgação",
            "Ex.: Textos curtos, fotos claras, sem emojis",
            "text",
            true,
          )}
        </section>
        <button
          className={button + " w-full sm:w-auto"}
          disabled={!ready || loadingImage}
          type="submit"
        >
          Salvar alterações
        </button>
        <AppNotice message={notice} error={error} />
      </form>
      <section className={panel}>
        <SectionTitle icon={CreditCard}>Minha assinatura</SectionTitle>
        <AccountSubscription />
        <AccountConsumption />
      </section>
      <section className={panel}>
        <SectionTitle icon={Settings}>Configurações e suporte</SectionTitle>
        <p className="text-sm leading-relaxed text-[#75535e]">
          Edite seus dados pessoais e do negócio nos campos acima.
        </p>
        <PasswordChange />
        {["Central de ajuda", "Termos de uso", "Política de privacidade"].map((label) => (
          <button key={label} disabled className={rowButton + " opacity-70"}>
            <span>{label}</span>
            <span className="rounded-full bg-[#F5DFE5] px-3 py-1 text-xs font-semibold text-[#895A68]">
              Em breve
            </span>
          </button>
        ))}
        <SignOut />
      </section>
    </div>
  );
}

function PasswordChange() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next.length < 8) {
      setError(true);
      setNotice("A nova senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    const { error } = await supabase.auth.updateUser({
      password: next,
      current_password: current,
    } as { password: string });
    if (error) {
      setError(true);
      setNotice(
        'Não foi possível alterar a senha. Confira a senha atual. Se você entra com Google ou Lovable, use "Esqueci minha senha" na tela de entrada para criar uma.',
      );
      return;
    }
    setError(false);
    setNotice("Senha alterada com sucesso!");
    setCurrent("");
    setNext("");
  }
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={rowButton}>
        <span>Alterar senha</span>
      </button>
    );
  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-[1.5rem] border border-[#F5DFE5] bg-[#FDF3F6] p-4 sm:p-5"
    >
      <label className="block text-sm font-medium text-[#563944]">
        <span>Senha atual</span>
        <input
          className={input}
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </label>
      <label className="block text-sm font-medium text-[#563944]">
        <span>Nova senha</span>
        <input
          className={input}
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className={button + " w-full sm:w-auto"}>Salvar nova senha</button>
        <button
          type="button"
          className={softButton}
          onClick={() => {
            setOpen(false);
            setNotice("");
          }}
        >
          Cancelar
        </button>
      </div>
      <AppNotice message={notice} error={error} />
    </form>
  );
}
function SignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function out() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOutAndClear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <button type="button" onClick={() => void out()} className={outlineButton + " w-full"}>
      <span>Sair da conta</span>
    </button>
  );
}

const subscriptionStatusLabels: Record<string, string> = {
  active: "Ativa",
  pending: "Pendente",
  suspended: "Suspensa",
  cancelled: "Cancelada",
  expired: "Expirada",
};

function AccountSubscription() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getAccountSubscription>>>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<Confirmation | null>(null);

  async function refresh() {
    try {
      setData(await getAccountSubscription());
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    let active = true;
    void getAccountSubscription()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sincronização por demanda: quando a assinatura está pendente (a usuária
  // voltou do checkout do Mercado Pago), consulta o estado dela no provedor
  // uma vez ao montar e recarrega o dado. Idempotente via dedupe do
  // livro-caixa, então a invocação dupla do StrictMode é segura. Se a
  // sincronização falhar de forma segura, a tela continua mostrando
  // "Aguardando confirmação".
  const [syncTried, setSyncTried] = useState(false);
  useEffect(() => {
    if (data?.status !== "pending" || syncTried) return;
    let active = true;
    setSyncTried(true);
    void syncSubscription()
      .then(() => getAccountSubscription())
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        // Falha segura: nada a fazer — a tela segue "Aguardando confirmação".
      });
    return () => {
      active = false;
    };
  }, [data?.status, syncTried]);

  function friendlyError(e: unknown, fallback: string) {
    return e instanceof Error && e.message ? e.message : fallback;
  }

  async function subscribe() {
    setBusy(true);
    setNotice("");
    try {
      const result = await startSubscription({ data: { planId: "basico" } });
      if ("waiting" in result && result.waiting) {
        setNotice(
          "Seu pagamento já está em andamento. Assim que o Mercado Pago confirmar, sua assinatura aparece aqui.",
        );
      } else if (result.checkoutUrl) {
        window.open(result.checkoutUrl, "_blank", "noopener,noreferrer");
        setNotice(
          "Abrimos o pagamento em outra aba. Assim que o pagamento for confirmado, sua assinatura aparece aqui.",
        );
      }
      await refresh();
    } catch (e) {
      setNotice(
        friendlyError(e, "Não foi possível iniciar a assinatura. Tente novamente mais tarde."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setConfirm(null);
    setBusy(true);
    setNotice("");
    try {
      const result = await cancelSubscription();
      if (result.alreadyCancelled) {
        setNotice("Sua assinatura já estava com o cancelamento programado.");
      } else {
        setNotice("Assinatura cancelada. Você mantém o acesso até o fim do período já pago.");
      }
      await refresh();
    } catch (e) {
      setNotice(friendlyError(e, "Não foi possível cancelar agora. Tente novamente mais tarde."));
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p className="text-sm leading-relaxed text-[#75535e]">
        Não foi possível consultar a assinatura.
      </p>
    );
  if (data === undefined)
    return <p className="text-sm leading-relaxed text-[#75535e]">Consultando assinatura...</p>;
  if (data === null)
    return (
      <div className="space-y-4 text-sm leading-relaxed text-[#563944]">
        <p>
          Você ainda não tem uma assinatura. Plano Básico — R$19,90 por mês, com as 9 ferramentas.
          Sem teste grátis: a cobrança começa na assinatura.
        </p>
        <button
          className={button + " w-full sm:w-auto"}
          disabled={busy}
          onClick={() => void subscribe()}
        >
          Assinar plano básico
        </button>
        <AppNotice message={notice} />
      </div>
    );

  const needsPayment = data.status === "pending";
  const canCancel = data.status === "active" && !data.cancelAtPeriodEnd;
  const canSubscribeAgain = ["suspended", "cancelled", "expired"].includes(data.status);

  return (
    <div className="space-y-4 text-sm leading-relaxed text-[#563944]">
      <div className="space-y-2.5 rounded-[1.5rem] border border-[#F5DFE5] bg-[#FDF3F6] p-4 sm:p-5">
        <p>Plano contratado: {data.plan ?? "Nome indisponível"}</p>
        <p className="flex flex-wrap items-center gap-2">
          Status registrado:
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#895A68]">
            {subscriptionStatusLabels[data.status] ?? "Indisponível"}
          </span>
        </p>
        {data.periodEnd && (
          <p>
            Fim do período:{" "}
            {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(
              new Date(data.periodEnd),
            )}
          </p>
        )}
        {data.cancelAtPeriodEnd && <p>Cancelamento programado para o fim do período.</p>}
        {data.hasAccess && (
          <p>
            <span className="inline-flex rounded-full bg-[#F5DFE5] px-3 py-1 text-xs font-semibold text-[#895A68]">
              Acesso liberado.
            </span>
          </p>
        )}
      </div>
      {needsPayment && (
        <>
          <p>Aguardando confirmação do pagamento.</p>
          <button
            className={button + " w-full sm:w-auto"}
            disabled={busy}
            onClick={() => void subscribe()}
          >
            Continuar pagamento
          </button>
        </>
      )}
      {canCancel && (
        <button
          className={outlineButton + " w-full sm:w-auto"}
          disabled={busy}
          onClick={() =>
            setConfirm({
              title: "Cancelar assinatura?",
              message:
                "Você mantém o acesso até o fim do período já pago e não haverá nova cobrança.",
              action: () => void cancel(),
            })
          }
        >
          Cancelar assinatura
        </button>
      )}
      {canSubscribeAgain && (
        <button
          className={button + " w-full sm:w-auto"}
          disabled={busy}
          onClick={() => void subscribe()}
        >
          Assinar novamente
        </button>
      )}
      <AppNotice message={notice} />
      <AppConfirm pending={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

function AccountConsumption() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getAccountConsumption>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void getAccountConsumption()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="space-y-2.5 rounded-[1.5rem] border border-[#F5DFE5] bg-[#FDF3F6] p-4 text-sm leading-relaxed text-[#563944] sm:p-5">
      <h3 className="font-semibold">Meu consumo de IA</h3>
      {failed && <p>Não foi possível consultar o consumo.</p>}
      {!data && !failed && <p>Carregando...</p>}
      {data && (
        <>
          <p>Período: {data.period}</p>
          <p>Plano de IA: {data.plan ?? "Sem plano"}</p>
          <p>Status do acesso: {data.status ?? "Sem acesso"}</p>
          <p>Vencimento do acesso: {data.endsAt ?? "Não informado"}</p>
          <p>
            Textos concluídos: {data.texts} / {data.textLimit ?? "Sem limite cadastrado"}
          </p>
          <p>
            Imagens concluídas: {data.images} / {data.imageLimit ?? "Sem limite cadastrado"}
          </p>
          <p>Operações pendentes não estão incluídas nesses totais.</p>
          <p>
            Créditos individuais disponíveis:{" "}
            {data.credits
              ? `${data.credits.text} de texto · ${data.credits.image} de imagem`
              : "Saldo indisponível"}
          </p>
        </>
      )}
    </div>
  );
}

function AdminAccess() {
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw Error("Sessão indisponível.");
        const role = await supabase.rpc("has_role", {
          _user_id: data.user.id,
          _role: "admin",
        });
        if (role.error) throw role.error;
        if (active) setAllowed(role.data === true);
      } catch {
        if (active) setFailed(true);
      }
    }
    void check();
    return () => {
      active = false;
    };
  }, []);
  if (failed)
    return (
      <p className="text-sm leading-relaxed text-[#75535e]">
        Não foi possível verificar as permissões da conta.
      </p>
    );
  if (!allowed) return null;
  return (
    <section className={panel}>
      <button type="button" className={button + " w-full sm:w-auto"} onClick={() => setOpen(!open)}>
        {open ? "Fechar Painel Administrativo" : "Painel Administrativo"}
      </button>
      {open && <AdminPanel />}
    </section>
  );
}
