import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { hydrate, pendingBackup, importBackup, dismissBackup } from "@/lib/cloud-sync";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id };
  },
  component: AuthenticatedLayout,
});

const shell = "flex min-h-screen items-center justify-center px-5 py-10 text-[#563944]";
function AuthenticatedLayout() {
  const { userId } = Route.useRouteContext();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setState("loading");
    try {
      await hydrate(userId);
      setBackup(!!pendingBackup());
      setState("ready");
    } catch {
      setState("error");
    }
  }, [userId]);
  useEffect(() => {
    void load();
  }, [load]);
  if (state === "loading")
    return (
      <main className={shell}>
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-[#F5DFE5] bg-white p-8 text-center shadow-[0_18px_40px_-24px_rgba(137,90,104,0.5)]">
          <span
            aria-hidden="true"
            className="mx-auto block h-10 w-10 animate-spin rounded-full border-4 border-[#F5DFE5] border-t-[#895A68]"
          />
          <p role="status" className="font-medium">
            Carregando seus dados…
          </p>
        </div>
      </main>
    );
  if (state === "error")
    return (
      <main className={shell}>
        <section className="w-full max-w-md space-y-4 rounded-3xl border border-[#F5DFE5] bg-white p-6 shadow-[0_18px_40px_-24px_rgba(137,90,104,0.5)] sm:p-8">
          <p>Não foi possível carregar seus dados. Verifique sua conexão.</p>
          <button
            onClick={() => void load()}
            className="min-h-12 w-full rounded-2xl bg-[#895A68] px-5 py-3 font-semibold text-white transition hover:bg-[#7A4F5D] active:scale-[0.98] sm:w-auto"
          >
            Tentar novamente
          </button>
        </section>
      </main>
    );
  return (
    <>
      {backup && (
        <div className="border-b border-[#C68C9D] bg-[#F5DFE5] px-5 py-4 text-sm text-[#563944]">
          <div className="mx-auto max-w-6xl space-y-3">
            <p>
              Encontramos dados salvos neste navegador antes da criação da sua conta. Importe
              somente se eles forem seus. Dados que já existem na sua conta não serão substituídos.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await importBackup(userId);
                    setBackup(false);
                    setNotice(
                      `Importação concluída: ${r.imported} grupo(s) de dados importado(s)` +
                        (r.existing ? `, ${r.existing} mantido(s) como já estavam na conta.` : "."),
                    );
                    setState("loading");
                    setState("ready");
                  } catch {
                    setNotice("Não foi possível importar. Nada foi apagado; tente novamente.");
                  }
                  setBusy(false);
                }}
                className="min-h-12 rounded-2xl bg-[#895A68] px-5 py-3 font-semibold text-white transition hover:bg-[#7A4F5D] active:scale-[0.98] disabled:opacity-50"
              >
                Importar para minha conta
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  dismissBackup();
                  setBackup(false);
                }}
                className="min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-5 py-3 font-semibold text-[#895A68] transition hover:border-[#C68C9D] active:scale-[0.98] disabled:opacity-50"
              >
                Não são meus
              </button>
            </div>
          </div>
        </div>
      )}
      {notice && (
        <p role="status" className="bg-[#F5DFE5] px-5 py-3 text-center text-sm">
          {notice}
        </p>
      )}
      <Outlet key={notice} />
    </>
  );
}
