import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppNotice } from "@/components/app-confirm";

export const Route = createFileRoute("/reset-password")({
  component: ResetPassword,
  head: () => ({ meta: [{ title: "Nova senha | Criarte Vendas" }] }),
});
function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError(true);
      setNotice("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(true);
      setNotice("Link expirado ou inválido. Peça um novo link.");
      return;
    }
    navigate({ to: "/", replace: true });
  }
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
      <form
        onSubmit={submit}
        className="cv-rise relative w-full max-w-sm space-y-5 rounded-[2rem] border border-[#F5DFE5] bg-white p-6 shadow-[0_24px_45px_-24px_rgba(137,90,104,0.55)] sm:p-8"
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-[#C68C9D] to-[#895A68] text-white shadow-[0_12px_20px_-10px_rgba(137,90,104,0.8)]">
            <Heart size={28} fill="currentColor" />
          </span>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-[#895A68]">
            Criarte Vendas
          </p>
          <p className="text-xs text-[#A06B7C]">Criarte com Propósito</p>
        </div>
        <h1 className="text-center text-xl font-semibold">Criar nova senha</h1>
        <label className="block text-sm font-medium">
          <span>Nova senha</span>
          <input
            className="mt-1.5 min-h-12 w-full rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="min-h-[52px] w-full rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-4 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98]">
          Salvar nova senha
        </button>
        <AppNotice message={notice} error={error} />
      </form>
    </main>
  );
}
