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

const shell = "min-h-screen bg-[#FFF7F1] p-6 text-[#563944]";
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
        <p role="status" className="text-center">
          Carregando seus dados…
        </p>
      </main>
    );
  if (state === "error")
    return (
      <main className={shell}>
        <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#F5DFE5] bg-white p-6">
          <p>Não foi possível carregar seus dados. Verifique sua conexão.</p>
          <button
            onClick={() => void load()}
            className="rounded-xl bg-[#895A68] px-4 py-2 text-white"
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
                className="rounded-xl bg-[#895A68] px-4 py-2 font-semibold text-white"
              >
                Importar para minha conta
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  dismissBackup();
                  setBackup(false);
                }}
                className="rounded-xl border border-[#C68C9D] bg-white px-4 py-2 text-[#895A68]"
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
