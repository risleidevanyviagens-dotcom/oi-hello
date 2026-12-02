<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- TypeScript: `noPropertyAccessFromIndexSignature`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are off in tsconfig.json — existing local-storage records use `Record<string,string>` throughout; re-enable only after typing those records.
- Data storage: every tool keeps reading/writing localStorage keys `criarte-vendas-v1-<collection>`; `src/lib/cloud-sync.ts` mirrors each write to `public.user_collections` (one jsonb row per user+collection, owner-only RLS) and hydrates the cache on sign-in — Cloud is the source of truth, localStorage is only a per-user cache cleared on sign-out.
- Pre-account browser data is set aside in `criarte-vendas-local-backup` and imported only after the user confirms; existing account rows are never overwritten.
- The app lives under `src/routes/_authenticated/` (ssr:false gate, sign-in at `/auth`).

- Final integration pending: Lovable-generated `src/generated/ai-gateway/models.d.ts` (188 formatting errors) and `src/integrations/supabase/types.ts` (264). Do not edit these or suppress checks. Format changed hand-written files with Prettier and validate TypeScript before commits; run tests and audit without real AI generation.

- Studio: local uniform-background segmentation requires preview approval; complex backgrounds need a validated local segmentation model (e.g. U2-Net or IS-Net, license and performance review pending). Never use generated product pixels. Admin: commercial billing, per-user overrides, per-feature switches, model alternatives and complete paginated reports require further integration. Keep real AI disabled and budget zero.
