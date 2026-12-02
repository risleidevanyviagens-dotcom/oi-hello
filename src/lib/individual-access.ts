import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const toolNames = [
  "offers",
  "messages",
  "sales-today",
  "calendar",
  "image-edit",
  "image-banner",
  "image-social",
] as const;

export const individualCommand = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("grant"),
    user: z.string().uuid(),
    kind: z.enum(["text", "image"]),
    quantity: z.number().int().min(1).max(100000),
    reason: z.string().trim().min(1).max(500),
    expires: z.string().datetime().nullable(),
  }),
  z.object({
    action: z.literal("revoke"),
    grant: z.string().uuid(),
    reason: z.string().trim().min(1).max(500),
  }),
  z.object({
    action: z.literal("permission"),
    user: z.string().uuid(),
    operation: z.enum(toolNames),
    enabled: z.boolean(),
    reason: z.string().trim().min(1).max(500),
  }),
]);

export type Grant = {
  id: string;
  kind: "text" | "image";
  quantity: number;
  expires_at: string | null;
  revoked_at: string | null;
};

export function availableCredits(grant: Grant, used: number, now: number) {
  if (grant.revoked_at || (grant.expires_at && Date.parse(grant.expires_at) <= now)) return 0;
  return Math.max(0, grant.quantity - used);
}

export function individualDatabase(client: unknown) {
  return client as SupabaseClient;
}
