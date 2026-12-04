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

Current budget is in gateway credits, not USD. A positive USD budget requires an authoritative credit-to-currency rate and atomic monetary reservation/accounting; no positive budget is authorized. Minha Conta counts completed operations using the same São Paulo monthly period as the reserve RPC. It displays individual credit balances separately and shows unavailable when the grant or consumption ledger cannot be read. Confirm period encoding and RLS against deployed database before release. Payment subscription status is not inferred from AI access status.

No Lovable credits or provider generations are needed for these schema specifications.

## Commercial subscriptions and payments

The current ai_plans and user_ai_plans tables are AI quotas, not commercial subscriptions. Do not reuse them as payment evidence.

- commercial_plans: id, name, enabled, benefits, linked ai_plan_id, created_at, updated_at; commercial_plan_prices: plan_id, interval (monthly/annual), currency BRL, integer amount_cents, version, enabled. Unpriced drafts are allowed; no default prices. Preserve historical price snapshots.
- commercial_coupons: unique normalized code, discount kind/value, expiration, maximum uses, eligible plans/intervals, enabled; coupon_redemptions: coupon_id, user_id, subscription_id, unique checkout reference. Reserve/redeem atomically, enforce expiration and limits, prevent reuse and negative totals.
- commercial_subscriptions: user_id, plan_id, price version, interval, status, period_start, period_end, cancel_at_period_end, provider reference, updated_at; append-only subscription_events for status changes and renewals. Enforce access on server, not only UI; define grace periods and cancellation/refund policies with owner before enabling. Preserve existing access until migration and entitlement policy are approved.
- commercial_payments: unique provider/payment reference, subscription_id, amount_cents, currency, status, paid_at, refund amount, event reference; payment_webhook_events: unique provider/event ID, received_at, processing state. Process verified events atomically and idempotently; reconcile out-of-order events and chargebacks. Never trust client payment claims.
- RLS: owners read their own subscriptions/payments; admin reads and audited configuration writes only; service role handles verified provider events. No client writes to payment status or entitlement. Use server-side role checks and transactional RPCs. Add indexes for owner, status, period and provider references.
- Admin RPCs for plan/price/benefit and coupon CRUD, audited manual suspension and renewal controls, paginated subscription/payment history and financial aggregates. Revenue must use confirmed payments net of refunds; recurring revenue uses active recurring contracts normalized by interval. Do not show missing data as zero.
- Account RPC for own commercial plan, status, renewal, payment history and benefits; separate commercial access from AI quota. Connect admin and account UI after types are regenerated.
- Provider selection requires explicit owner approval. Configure sandbox first, provider account credentials and webhook signing secret in Lovable Secrets, never in browser or repository. Implement signature verification, replay protection, idempotency, reconciliation, checkout and cancellation adapters only for approved provider. No live transactions, no credentials requested now.
- Test RLS, cross-user isolation, concurrent coupon redemption, renewal, expiry, suspension, duplicate webhooks, refunds, and financial aggregation with mocks/sandbox. Do not enable commercial gating or live payments before approval and end-to-end validation.

Generated client types already describe commercial tables. Their presence does not verify deployed RLS, RPCs, or constraints. The app includes provider-neutral validation and a disabled payment adapter. Commercial CRUD, subscription enforcement, financial reporting and account subscription display still require integration. Do not store financial or entitlement records in user-editable localStorage.

## Integration verification

- The gateway calls `ai_reserve_individual` without a legacy fallback. Confirm its deployment and the grant, consumption and permission tables before validating individual access. The SQL under `docs/` is not applied by GitHub CI.
- In a Supabase test environment, verify that only `service_role` can execute the reserve function, that each signed-in account sees only its own data, and that a user cannot grant credits, escalate a role, or write usage. Exercise duplicate requests, concurrent reservations of the last credit, expired grants and explicit tool denial without contacting the gateway.
- Keep generation disabled and the budget at zero. Both app settings commands now reject attempts to enable generation or set a positive budget. Verify the deployed settings and authorization flag separately.
- Commercial integration needs the deployed schema and approved prices, subscription and refund rules, and a payment provider before enabling checkout. Store its sandbox credentials and webhook signing secret in the external service configuration.
- Baseline CI on `c2057957` passed TypeScript, 98 automated tests, the production build and the dependency audit. Lint reported 188 formatting errors in the generated model file and 682 in generated Supabase types, plus 10 warnings. Keep the generated files and lint checks intact.
- Next checkpoint: confirm the Supabase objects and isolation in a test environment, then connect the commercial catalog and account view to the verified schema.
