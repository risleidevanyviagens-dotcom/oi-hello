// Assinaturas comerciais no painel administrativo (aba "Assinaturas").
// Lista as assinaturas do plano pago com filtros e paginação, mostra o
// detalhe (pagamentos e eventos) e permite cancelar (ao fim do período) e
// reembolsar um pagamento — sempre com confirmação em duas etapas.
// O e-mail da usuária vem da lista de usuárias do painel (`getAdminData`).
import { useEffect, useState } from "react";
import {
  adminCancelCommercialSubscription,
  adminGetCommercialSubscription,
  adminListCommercialSubscriptions,
  adminRefundCommercialPayment,
} from "../lib/subscription-admin-api";
import { AppConfirm, AppNotice } from "./app-confirm";
import type { Confirmation } from "./app-confirm";

type AdminUser = { id: string; email: string };

const statusLabels: Record<string, string> = {
  active: "Ativa",
  pending: "Pendente",
  suspended: "Suspensa",
  cancelled: "Cancelada",
  expired: "Expirada",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

function formatMoney(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function parseReaisToCents(value: string): number | null {
  const parsed = Number(value.replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100);
}

export function CommercialSubscriptions({ users }: { users: AdminUser[] }) {
  const [status, setStatus] = useState("");
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState(0);
  const [list, setList] = useState<Awaited<
    ReturnType<typeof adminListCommercialSubscriptions>
  > | null>(null);
  const [failed, setFailed] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<
    ReturnType<typeof adminGetCommercialSubscription>
  > | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [refundAmount, setRefundAmount] = useState<Record<string, string>>({});

  const emailById = new Map(users.map((u) => [u.id, u.email]));
  const field = "rounded-xl border border-[#C68C9D] bg-white p-2";
  const action = "rounded-xl bg-[#895A68] px-4 py-2 text-white disabled:opacity-50";

  async function loadList(nextPage: number, nextStatus: string, nextUserId: string) {
    setFailed(false);
    try {
      setList(
        await adminListCommercialSubscriptions({
          data: {
            page: nextPage,
            ...(nextStatus ? { status: nextStatus } : {}),
            ...(nextUserId ? { userId: nextUserId } : {}),
          },
        }),
      );
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    void loadList(0, "", "");
  }, []);

  async function openDetail(id: string) {
    setBusy(true);
    setNotice("");
    try {
      setDetail(await adminGetCommercialSubscription({ data: { id } }));
      setDetailId(id);
    } catch {
      setNotice("Não foi possível abrir a assinatura.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshDetail() {
    if (!detailId) return;
    try {
      setDetail(await adminGetCommercialSubscription({ data: { id: detailId } }));
    } catch {
      setNotice("Não foi possível atualizar a assinatura.");
    }
  }

  function friendlyError(e: unknown, fallback: string) {
    return e instanceof Error && e.message ? e.message : fallback;
  }

  async function cancel() {
    if (!detailId) return;
    setConfirm(null);
    setBusy(true);
    setNotice("");
    try {
      const result = await adminCancelCommercialSubscription({ data: { id: detailId } });
      setNotice(
        result.alreadyCancelled
          ? "Essa assinatura já estava com o cancelamento programado."
          : "Assinatura cancelada. O acesso continua até o fim do período já pago.",
      );
      await refreshDetail();
      await loadList(page, status, userId);
    } catch (e) {
      setNotice(friendlyError(e, "Não foi possível cancelar agora. Tente novamente mais tarde."));
    } finally {
      setBusy(false);
    }
  }

  async function refund(paymentId: string, remainingCents: number) {
    const cents = parseReaisToCents(refundAmount[paymentId] ?? "");
    if (cents === null || cents > remainingCents) {
      setNotice("Informe um valor válido para o reembolso.");
      return;
    }
    setConfirm(null);
    setBusy(true);
    setNotice("");
    try {
      const result = await adminRefundCommercialPayment({
        data: { paymentId, amountCents: cents },
      });
      setNotice(
        `Reembolso registrado: ${formatMoney(cents)}. Total reembolsado desse pagamento: ${formatMoney(result.refundedAmountCents)}.`,
      );
      await refreshDetail();
    } catch (e) {
      setNotice(friendlyError(e, "Não foi possível reembolsar agora. Tente novamente mais tarde."));
    } finally {
      setBusy(false);
    }
  }

  if (detail && detailId) {
    const sub = detail.subscription;
    return (
      <div className="space-y-3 text-sm">
        <button className={action} disabled={busy} onClick={() => setDetail(null)}>
          Voltar à lista
        </button>
        <p>
          {emailById.get(sub.user_id) || sub.user_id} — {sub.plan_name ?? sub.plan_id}
        </p>
        <p>Status: {statusLabels[sub.status] ?? sub.status}</p>
        <p>
          Período: {formatDate(sub.period_start)} até {formatDate(sub.period_end)}
        </p>
        <p>Valor contratado: {formatMoney(sub.contracted_amount_cents)}</p>
        {sub.cancel_at_period_end && <p>Cancelamento programado para o fim do período.</p>}
        {!sub.cancel_at_period_end && (
          <button
            className="rounded-xl border border-[#C68C9D] px-4 py-2 text-sm font-semibold text-[#895A68]"
            disabled={busy}
            onClick={() =>
              setConfirm({
                title: "Cancelar assinatura?",
                message:
                  "A cobrança é cancelada no Mercado Pago e a usuária mantém o acesso até o fim do período já pago.",
                action: () => void cancel(),
              })
            }
          >
            Cancelar assinatura
          </button>
        )}
        <h3 className="font-semibold">Pagamentos</h3>
        {detail.payments.length === 0 && <p>Nenhum pagamento registrado.</p>}
        {detail.payments.map((p) => {
          const remaining = p.amount_cents - p.refunded_amount_cents;
          return (
            <div key={p.id} className="space-y-2 rounded-xl border border-[#F5DFE5] p-3">
              <p>
                {formatMoney(p.amount_cents)} — {p.status}
                {p.paid_at ? ` — pago em ${formatDate(p.paid_at)}` : ""}
              </p>
              {p.refunded_amount_cents > 0 && (
                <p>Reembolsado: {formatMoney(p.refunded_amount_cents)}</p>
              )}
              {remaining > 0 && p.status === "approved" && (
                <div className="flex flex-wrap items-center gap-2">
                  <label>
                    Reembolsar (R$){" "}
                    <input
                      className={field}
                      inputMode="decimal"
                      value={refundAmount[p.id] ?? ""}
                      placeholder={formatMoney(remaining)}
                      onChange={(e) =>
                        setRefundAmount((previous) => ({ ...previous, [p.id]: e.target.value }))
                      }
                    />
                  </label>
                  <button
                    className={action}
                    disabled={busy}
                    onClick={() =>
                      setConfirm({
                        title: "Reembolsar pagamento?",
                        message: `O valor volta para a usuária no Mercado Pago. A assinatura não muda.`,
                        action: () => void refund(p.id, remaining),
                      })
                    }
                  >
                    Reembolsar
                  </button>
                </div>
              )}
            </div>
          );
        })}
        <h3 className="font-semibold">Histórico</h3>
        {detail.events.length === 0 && <p>Nenhum evento registrado.</p>}
        {detail.events.map((e) => (
          <p key={e.id}>
            {formatDate(e.created_at)} — {e.event_type}
          </p>
        ))}
        <AppNotice message={notice} />
        <AppConfirm pending={confirm} onClose={() => setConfirm(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      <h3 className="font-semibold">Assinaturas comerciais</h3>
      <div className="flex flex-wrap gap-2">
        <select
          className={field}
          value={userId}
          onChange={(e) => {
            const next = e.target.value;
            setUserId(next);
            setPage(0);
            void loadList(0, status, next);
          }}
        >
          <option value="">Todas as usuárias</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.email || u.id}
            </option>
          ))}
        </select>
        <select
          className={field}
          value={status}
          onChange={(e) => {
            const next = e.target.value;
            setStatus(next);
            setPage(0);
            void loadList(0, next, userId);
          }}
        >
          <option value="">Todos os status</option>
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {failed && <p role="alert">Não foi possível consultar as assinaturas.</p>}
      {!list && !failed && <p>Consultando assinaturas...</p>}
      {list && (
        <>
          <p>Total: {list.count} assinatura(s).</p>
          {list.rows.length === 0 && <p>Nenhuma assinatura para esses filtros.</p>}
          {list.rows.map((s) => (
            <div key={s.id} className="space-y-1 rounded-xl border border-[#F5DFE5] p-3">
              <p>
                {emailById.get(s.user_id) || s.user_id} — {s.plan_name ?? s.plan_id}
              </p>
              <p>
                {statusLabels[s.status] ?? s.status}
                {s.period_end ? ` — até ${formatDate(s.period_end)}` : ""}
                {s.cancel_at_period_end ? " — cancelamento programado" : ""}
              </p>
              <button className={action} disabled={busy} onClick={() => void openDetail(s.id)}>
                Ver
              </button>
            </div>
          ))}
          <p>Página {page + 1}</p>
          <button
            className={action}
            disabled={page === 0 || busy}
            onClick={() => {
              const next = page - 1;
              setPage(next);
              void loadList(next, status, userId);
            }}
          >
            Anterior
          </button>{" "}
          <button
            className={action}
            disabled={(page + 1) * 50 >= list.count || busy}
            onClick={() => {
              const next = page + 1;
              setPage(next);
              void loadList(next, status, userId);
            }}
          >
            Próxima
          </button>
        </>
      )}
      <AppNotice message={notice} />
      <AppConfirm pending={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
