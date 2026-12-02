import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { AdminPanel } from "../components/admin-panel";
const checkAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAdmin } = await import("../lib/admin-auth.server");
    try {
      await requireAdmin(context.supabase as never, context.userId);
      return { authorized: true };
    } catch {
      return { authorized: false };
    }
  });
export const Route = createFileRoute("/admin")({
  ssr: false,
  loader: async () => {
    try {
      return await checkAdmin();
    } catch {
      return { authorized: false };
    }
  },
  component: AdminRoute,
});
function AdminRoute() {
  const { authorized } = Route.useLoaderData();
  if (authorized) return <AdminPanel />;
  return (
    <main className="min-h-screen bg-[#FFF7F1] p-6 text-[#563944]">
      <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#F5DFE5] bg-white p-6">
        <h1 className="text-xl font-semibold">Acesso restrito</h1>
        <p>
          Entre com uma conta que possua permissão administrativa.
        </p>
        <Link to="/" className="inline-block rounded-xl bg-[#895A68] px-4 py-2 text-white">
          Voltar ao início
        </Link>
      </section>
    </main>
  );
}
