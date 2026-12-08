import { useEffect, useState } from "react";
import { getIndividualAccess, manageIndividualAccess } from "../lib/individual-management";
import { toolNames } from "../lib/individual-access";
import type { individualCommand } from "../lib/individual-access";
import type { z } from "zod";

export function IndividualAccess({ users }: { users: { id: string; email: string }[] }) {
  const [user, setUser] = useState("");
  const [kind, setKind] = useState<"text" | "image">("text");
  const [quantity, setQuantity] = useState("1");
  const [expires, setExpires] = useState("");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<Awaited<ReturnType<typeof getIndividualAccess>> | null>(null);
  useEffect(() => {
    let active = true;
    setData(null);
    if (user)
      void getIndividualAccess({ data: { user } })
        .then((result) => {
          if (active) setData(result);
        })
        .catch(() => {
          if (active) setNotice("Não foi possível consultar os créditos e permissões.");
        });
    return () => {
      active = false;
    };
  }, [user, version]);
  async function change(command: z.infer<typeof individualCommand>) {
    setBusy(true);
    setNotice("");
    try {
      await manageIndividualAccess({ data: command });
      setVersion((v) => v + 1);
      setNotice("Alteração registrada.");
    } catch {
      setNotice("Alteração não realizada.");
    } finally {
      setBusy(false);
    }
  }
  const field = "rounded-xl border border-[#C68C9D] p-2";
  return (
    <fieldset disabled={busy} className="grid gap-2">
      <legend className="font-semibold">Créditos e permissões individuais de IA</legend>
      <p>O bloqueio geral da IA permanece ativo.</p>
      <select
        className={field}
        value={user}
        onChange={(e) => {
          setData(null);
          setUser(e.target.value);
          setNotice("");
        }}
      >
        <option value="">Selecione usuária</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.email || u.id}
          </option>
        ))}
      </select>
      {data && (
        <>
          <label>
            Justificativa
            <input className={field} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <select
            className={field}
            value={kind}
            onChange={(e) => setKind(e.target.value === "text" ? "text" : "image")}
          >
            <option value="text">Textos</option>
            <option value="image">Imagens</option>
          </select>
          <label>
            Quantidade
            <input
              className={field}
              type="number"
              min="1"
              max="100000"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          <label>
            Vencimento (opcional)
            <input
              className={field}
              type="date"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </label>
          <button
            className={field}
            disabled={!reason.trim()}
            onClick={() =>
              change({
                action: "grant",
                user,
                kind,
                quantity: Number(quantity),
                reason,
                expires: expires ? new Date(expires + "T23:59:59-03:00").toISOString() : null,
              })
            }
          >
            Conceder créditos
          </button>
          {(["text", "image"] as const).map((k) => (
            <p key={k}>
              Saldo {k === "text" ? "textos" : "imagens"}:{" "}
              {data.grants.filter((g) => g.kind === k).reduce((sum, g) => sum + g.available, 0)}
            </p>
          ))}
          {data.grants.length === 0 && (
            <p>
              Você ainda não concedeu nenhum crédito para esta usuária. Preencha a
              justificativa e toque em “Conceder créditos” para começar.
            </p>
          )}
          {data.grants.map((g) => (
            <div key={g.id} className={field}>
              <p>
                {g.kind}: {g.available}/{g.quantity} —{" "}
                {g.revoked_at ? "Revogado" : g.expires_at || "Sem vencimento"}
              </p>
              <button
                disabled={!!g.revoked_at || !reason.trim()}
                onClick={() => change({ action: "revoke", grant: g.id, reason })}
              >
                Revogar
              </button>
            </div>
          ))}
          {toolNames.map((operation) => (
            <div key={operation} className={field}>
              <p>
                {operation}:{" "}
                {data.permissions.find((p) => p.operation === operation)?.enabled === false
                  ? "Bloqueada"
                  : "Sem bloqueio individual"}
              </p>
              {[false, true].map((enabled) => (
                <button
                  key={String(enabled)}
                  className={field}
                  disabled={!reason.trim()}
                  onClick={() => change({ action: "permission", user, operation, enabled, reason })}
                >
                  {enabled ? "Liberar" : "Bloquear"}
                </button>
              ))}
            </div>
          ))}
        </>
      )}
      <p role="status">{notice}</p>
    </fieldset>
  );
}
