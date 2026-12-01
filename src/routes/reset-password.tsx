import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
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
    <main className="min-h-screen bg-[#FFF7F1] px-5 py-10 text-[#563944]">
      <form
        onSubmit={submit}
        className="mx-auto max-w-sm space-y-4 rounded-2xl border border-[#F5DFE5] bg-white p-6"
      >
        <h1 className="text-xl font-semibold">Criar nova senha</h1>
        <label className="block space-y-1 text-sm font-medium">
          <span>Nova senha</span>
          <input
            className="w-full rounded-xl border border-[#C68C9D] px-3 py-2 text-sm"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="w-full rounded-xl bg-[#895A68] px-4 py-3 text-sm font-semibold text-white">
          Salvar nova senha
        </button>
        <AppNotice message={notice} error={error} />
      </form>
    </main>
  );
}
