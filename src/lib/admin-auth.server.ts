// Server-only. Roles live in public.user_roles and are checked with has_role() as the signed-in user.
export type Role = "admin" | "user";
export type VerifiedSession = { userId: string; role: Role };
type RoleClient = {
  rpc: (
    fn: "has_role",
    args: { _user_id: string; _role: "admin" },
  ) => PromiseLike<{
    data: boolean | null;
    error: unknown;
  }>;
};
export async function getVerifiedSession(
  supabase?: RoleClient,
  userId?: string,
): Promise<VerifiedSession | null> {
  if (!supabase || !userId) return null;
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) return null;
  return { userId, role: data === true ? "admin" : "user" };
}
export function hasAdminPermission(session: VerifiedSession | null): boolean {
  return !!session?.userId && session.role === "admin";
}
export async function requireAdmin(supabase?: RoleClient, userId?: string) {
  const session = await getVerifiedSession(supabase, userId);
  if (!session || !hasAdminPermission(session))
    throw new Error("Acesso administrativo não autorizado.");
  return session;
}
