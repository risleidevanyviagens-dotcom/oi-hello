import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SocialButtons } from "@/components/social-buttons";
import { AppNotice } from "@/components/app-confirm";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Entrar | Criarte Vendas" }] }),
});
const input = "w-full rounded-xl border border-[#C68C9D] bg-white px-3 py-2 text-sm";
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
    <main className="min-h-screen bg-[#FFF7F1] px-5 py-10 text-[#563944]">
      <section className="mx-auto max-w-sm space-y-5 rounded-2xl border border-[#F5DFE5] bg-white p-6">
        <div>
          <p className="text-2xl font-semibold tracking-tight text-[#895A68]">Criarte Vendas</p>
          <p className="text-xs text-[#895A68]">Criarte com Propósito</p>
        </div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {mode !== "recuperar" && (
          <>
            <SocialButtons onError={(m) => show(m, true)} />
            <p className="text-center text-xs text-[#75535e]">ou use seu e-mail</p>
          </>
        )}
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1 text-sm font-medium">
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
            <label className="block space-y-1 text-sm font-medium">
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
            className="w-full rounded-xl bg-[#895A68] px-4 py-3 text-sm font-semibold text-white"
          >
            {mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Enviar link"}
          </button>
        </form>
        <AppNotice message={notice} error={error} />
        <div className="flex flex-col gap-2 text-sm text-[#895A68]">
          {mode !== "entrar" && (
            <button
              className="underline"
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
              className="underline"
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
              className="underline"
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
