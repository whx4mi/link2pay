begin;
create table if not exists public.store_service_profiles (
  store_id uuid primary key references public.stores(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  package text not null default 'setup' check (package in ('setup', 'setup_support')),
  setup_fee numeric(12,2) not null default 0 check (setup_fee between 0 and 100000),
  support_monthly_fee numeric(12,2) not null default 0 check (support_monthly_fee between 0 and 100000),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'preparing' check (status in ('preparing', 'delivered')),
  invited_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.store_service_profiles enable row level security;
revoke all on public.store_service_profiles from anon, authenticated;
grant all on public.store_service_profiles to service_role;

-- Loja, serviço, trial e auditoria são criados juntos; a conta Auth é compensada
-- pela API se a transação falhar. RPC sem permissão de execução pública.
create or replace function public.provision_managed_store(
  p_owner_id uuid, p_admin_id uuid, p_admin_email text,
  p_name text, p_slug text, p_segment text, p_whatsapp text,
  p_package text, p_setup_fee numeric, p_support_monthly_fee numeric, p_notes text,
  p_trial_until timestamptz
) returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare new_store_id uuid;
begin
  if not exists (select 1 from public.platform_admins where user_id = p_admin_id and active and role in ('owner', 'ops')) then
    raise exception 'Administrador persistido sem permissão' using errcode = '42501';
  end if;
  insert into public.stores (owner_id, name, slug, segment, whatsapp, plan, pro_until, suspended, selfservice_enabled, pay_on_delivery_enabled)
    values (p_owner_id, p_name, p_slug, p_segment, nullif(p_whatsapp, ''), 'pro', p_trial_until, false, false, true)
    returning id into new_store_id;
  insert into public.store_service_profiles (store_id, created_by, package, setup_fee, support_monthly_fee, notes)
    values (new_store_id, p_admin_id, p_package, p_setup_fee, p_support_monthly_fee, p_notes);
  insert into public.subscription_events (store_id, type, meta)
    values (new_store_id, 'trial_started', jsonb_build_object('source', 'admin_onboarding', 'by', p_admin_email));
  insert into public.admin_audit_log (admin_id, admin_email, action, target_store, meta)
    values (p_admin_id, p_admin_email, 'managed_store_created', new_store_id, jsonb_build_object('owner_id', p_owner_id));
  return new_store_id;
end;
$$;
revoke all on function public.provision_managed_store(uuid,uuid,text,text,text,text,text,text,numeric,numeric,text,timestamptz) from public, anon, authenticated;
grant execute on function public.provision_managed_store(uuid,uuid,text,text,text,text,text,text,numeric,numeric,text,timestamptz) to service_role;
notify pgrst, 'reload schema';
commit;
