import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SocialButtons } from "@/components/social-buttons";
import { AppNotice } from "@/components/app-confirm";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Entrar | Criarte Vendas" }] }),
});
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const linkButton =
  "flex min-h-11 w-full items-center justify-center rounded-2xl px-4 py-2 font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98]";
function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "criar" | "recuperar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  function show(m: string, e = false) {
    setNotice(m);
    setError(e);
  }
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setBusy(true);
    show("");
    if (mode === "entrar") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) show("E-mail ou senha incorretos, ou e-mail ainda não confirmado.", true);
      else navigate({ to: "/", replace: true });
    } else if (mode === "criar") {
      if (password.length < 8) {
        show("A senha precisa ter pelo menos 8 caracteres.", true);
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) show("Não foi possível criar a conta. Verifique os dados.", true);
      else show("Conta criada! Confirme pelo link enviado ao seu e-mail para entrar.");
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) show("Não foi possível enviar o e-mail. Tente novamente.", true);
      else show("Se houver uma conta com esse e-mail, enviamos um link para criar nova senha.");
    }
    setBusy(false);
  }
  const title = mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Recuperar senha";
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 text-[#563944]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[#F5DFE5] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#E9EEF0] blur-3xl"
      />
      <section className="cv-rise relative w-full max-w-sm space-y-5 rounded-[2rem] border border-[#F5DFE5] bg-white p-6 shadow-[0_24px_45px_-24px_rgba(137,90,104,0.55)] sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-[#C68C9D] to-[#895A68] text-white shadow-[0_12px_20px_-10px_rgba(137,90,104,0.8)]">
            <Heart size={28} fill="currentColor" />
          </span>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-[#895A68]">
            Criarte Vendas
          </p>
          <p className="text-xs text-[#A06B7C]">Criarte com Propósito</p>
        </div>
        <h1 className="text-center text-xl font-semibold">{title}</h1>
        {mode !== "recuperar" && (
          <>
            <SocialButtons onError={(m) => show(m, true)} />
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px flex-1 bg-[#F5DFE5]" />
              <span className="text-xs text-[#75535e]">ou use seu e-mail</span>
              <span aria-hidden="true" className="h-px flex-1 bg-[#F5DFE5]" />
            </div>
          </>
        )}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium">
            <span>E-mail</span>
            <input
              className={input}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {mode !== "recuperar" && (
            <label className="block text-sm font-medium">
              <span>Senha</span>
              <input
                className={input}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <button
            disabled={busy}
            className="min-h-[52px] w-full rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-4 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50"
          >
            {mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Enviar link"}
          </button>
        </form>
        <AppNotice message={notice} error={error} />
        <div className="space-y-1 text-sm">
          {mode !== "entrar" && (
            <button
              className={linkButton}
              onClick={() => {
                setMode("entrar");
                show("");
              }}
            >
              Já tenho conta
            </button>
          )}
          {mode !== "criar" && (
            <button
              className={linkButton}
              onClick={() => {
                setMode("criar");
                show("");
              }}
            >
              Criar uma conta
            </button>
          )}
          {mode === "entrar" && (
            <button
              className={linkButton}
              onClick={() => {
                setMode("recuperar");
                show("");
              }}
            >
              Esqueci minha senha
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
