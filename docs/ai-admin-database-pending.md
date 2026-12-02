# Pending Lovable database integration

No migrations or generated types were changed. Keep generation_enabled=false and monthly_budget_credits=0 throughout.

## Individual credits independent of plan

- Add an admin-managed credit grant ledger with UUID primary key, user_id referencing auth.users, kind (text or image), integer positive quantity, expiry, created_at, created_by and reason; add revocation and consumption records with unique request/reservation IDs.
- Enable RLS: owners can read their own grants; only verified admins can grant/revoke via audited server functions. No direct user writes. Add indexes on user_id, kind and expiry.
- Extend ai_reserve atomically to lock and consume eligible grants, enforce expiry, prevent double spending and retain global budget, model and generation checks. Reconcile uncertain operations without automatic refunds. Define whether grants supplement or replace plan quotas before activation.
- Add owner-only balance RPC and audited admin grant/revoke RPC; regenerate types in Lovable and integrate UI after database deployment.

## Individual tool permissions

- Add user_ai_tool_permissions with user_id, operation (offers, messages, sales-today, calendar, image-edit, image-banner, image-social), enabled, updated_by and updated_at; composite primary key (user_id, operation).
- RLS: owner read only; admin writes via audited RPC. Missing override inherits existing plan access; explicit denial takes precedence. Explicit allowance never bypasses global generation block, budget, model or entitlement checks.
- Extend ai_reserve to check operation permissions atomically before reservation. Add server-side tests for cross-user access, denial, concurrent reservations and global block.
- Regenerate types in Lovable and wire admin and account interfaces only after schema deployment.

## Budget and usage

Current budget is in gateway credits, not USD. A positive USD budget requires an authoritative credit-to-currency rate and atomic monetary reservation/accounting; no positive budget is authorized. Current account counts show completed operations only, not spendable balance. Confirm period encoding and RLS against deployed database before release. Payment subscription status is not inferred from AI access status.

No Lovable credits or provider generations are needed for these schema specifications.
