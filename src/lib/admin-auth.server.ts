// This module must remain server-only. No authentication provider is connected yet.
export type Role = "admin" | "user";
export type VerifiedSession = { userId: string; role: Role };
export async function getVerifiedSession(): Promise<VerifiedSession | null> {
  // Future: validate the session with the authentication provider and read role from trusted server storage.
  return null;
}
export function hasAdminPermission(session: VerifiedSession | null): boolean {
  return !!session?.userId && session.role === "admin";
}
export async function requireAdmin() {
  const session = await getVerifiedSession();
  if (!session || !hasAdminPermission(session))
    throw new Error("Acesso administrativo não autorizado.");
  return session;
}
