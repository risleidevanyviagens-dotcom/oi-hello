create type public.app_role as enum ('admin', 'user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.ai_settings (
  id boolean primary key default true check (id),
  generation_enabled boolean not null default false,
  monthly_budget_credits numeric(12,4) not null default 0 check (monthly_budget_credits >= 0),
  estimated_text_credits numeric(12,4) not null default 0.5 check (estimated_text_credits > 0),
  estimated_image_credits numeric(12,4) not null default 2 check (estimated_image_credits > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.ai_settings (id) values (true);
grant select on public.ai_settings to authenticated;
grant update on public.ai_settings to authenticated;
grant all on public.ai_settings to service_role;
alter table public.ai_settings enable row level security;
create policy "Signed-in users read AI settings" on public.ai_settings for select to authenticated using (true);
create policy "Admins update AI settings" on public.ai_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create table public.ai_models (
  kind text primary key check (kind in ('text','imageEdit','imageCreate')),
  model text not null,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.ai_models (kind, model) values
  ('text','openai/gpt-6-astra'),('imageEdit','openai/gpt-image-2.5-sunburst'),('imageCreate','openai/gpt-image-2.5-sunburst');
grant select, update on public.ai_models to authenticated;
grant all on public.ai_models to service_role;
alter table public.ai_models enable row level security;
create policy "Admins read AI models" on public.ai_models for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update AI models" on public.ai_models for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create table public.ai_plans (
  id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  name text not null,
  text_limit integer not null default 0 check (text_limit >= 0),
  image_limit integer not null default 0 check (image_limit >= 0),
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.ai_plans to authenticated;
grant all on public.ai_plans to service_role;
alter table public.ai_plans enable row level security;
create policy "Signed-in users read AI plans" on public.ai_plans for select to authenticated using (true);
create policy "Admins insert AI plans" on public.ai_plans for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update AI plans" on public.ai_plans for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete AI plans" on public.ai_plans for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.user_ai_plans (
  user_id uuid primary key,
  plan_id text not null references public.ai_plans(id),
  status text not null default 'active' check (status in ('active','trial','expired','cancelled','suspended')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index user_ai_plans_plan_id_idx on public.user_ai_plans (plan_id);
grant select, insert, update, delete on public.user_ai_plans to authenticated;
grant all on public.user_ai_plans to service_role;
alter table public.user_ai_plans enable row level security;
create policy "Owners and admins read AI plan" on public.user_ai_plans for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert user plans" on public.user_ai_plans for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update user plans" on public.user_ai_plans for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete user plans" on public.user_ai_plans for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.ai_operations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  request_id uuid not null,
  operation text not null,
  kind text not null check (kind in ('text','imageEdit','imageCreate')),
  model text not null,
  period date not null,
  status text not null default 'reserved' check (status in ('reserved','completed','uncertain','refunded')),
  estimated_credits numeric(12,6) not null,
  actual_credits numeric(12,6),
  provider_id text,
  usage jsonb,
  asset_path text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, request_id)
);
create index ai_operations_user_created_idx on public.ai_operations (user_id, created_at desc);
create index ai_operations_period_idx on public.ai_operations (period);
grant select on public.ai_operations to authenticated;
grant all on public.ai_operations to service_role;
alter table public.ai_operations enable row level security;
create policy "Owners and admins read AI usage" on public.ai_operations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.ai_admin_audit (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ai_admin_audit_created_idx on public.ai_admin_audit (created_at desc);
grant select, insert on public.ai_admin_audit to authenticated;
grant all on public.ai_admin_audit to service_role;
alter table public.ai_admin_audit enable row level security;
create policy "Admins read audit" on public.ai_admin_audit for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins write own audit" on public.ai_admin_audit for insert to authenticated
  with check (admin_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'admin')));

-- Atomic reservation; server-only (service_role). Returns null row fields on denial via reason.
create or replace function public.ai_reserve(_user uuid, _request uuid, _kind text, _operation text)
returns table (reservation_id uuid, model text, reason text)
language plpgsql security definer set search_path = public
as $$
declare
  s public.ai_settings; m public.ai_models; up public.user_ai_plans; p public.ai_plans;
  per date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  used int; spent numeric; est numeric; new_id uuid;
begin
  if _kind not in ('text','imageEdit','imageCreate') then return query select null::uuid, null::text, 'invalid_kind'; return; end if;
  perform pg_advisory_xact_lock(hashtext('ai_budget'));
  if exists (select 1 from ai_operations where user_id = _user and request_id = _request) then
    return query select null::uuid, null::text, 'duplicate'; return; end if;
  select * into s from ai_settings where id;
  if not found or not s.generation_enabled then return query select null::uuid, null::text, 'disabled'; return; end if;
  select * into m from ai_models where kind = _kind;
  if not found or not m.enabled then return query select null::uuid, null::text, 'model_disabled'; return; end if;
  select * into up from user_ai_plans where user_id = _user;
  if not found or up.status not in ('active','trial') or now() < up.starts_at or now() >= up.ends_at then
    return query select null::uuid, null::text, 'no_plan'; return; end if;
  select * into p from ai_plans where id = up.plan_id;
  if not found or not p.enabled then return query select null::uuid, null::text, 'no_plan'; return; end if;
  select count(*) into used from ai_operations o where o.user_id = _user and o.period = per and o.status <> 'refunded'
    and ((_kind = 'text' and o.kind = 'text') or (_kind <> 'text' and o.kind <> 'text'));
  if used >= (case when _kind = 'text' then p.text_limit else p.image_limit end) then
    return query select null::uuid, null::text, 'limit'; return; end if;
  est := case when _kind = 'text' then s.estimated_text_credits else s.estimated_image_credits end;
  select coalesce(sum(coalesce(actual_credits, estimated_credits)), 0) into spent from ai_operations o
    where o.period = per and o.status <> 'refunded';
  if spent + est > s.monthly_budget_credits then return query select null::uuid, null::text, 'budget'; return; end if;
  insert into ai_operations (user_id, request_id, operation, kind, model, period, estimated_credits)
    values (_user, _request, left(_operation, 40), _kind, m.model, per, est) returning id into new_id;
  return query select new_id, m.model, null::text;
end $$;
revoke execute on function public.ai_reserve(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ai_reserve(uuid, uuid, text, text) to service_role;