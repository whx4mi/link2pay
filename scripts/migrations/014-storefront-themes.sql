-- Temas separados da loja: leitura pública só passa pelo DTO da API (published).
begin;
create table if not exists public.storefront_settings (
  store_id uuid primary key references public.stores(id) on delete cascade,
  draft jsonb,
  published jsonb,
  revision integer not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  check (draft is null or (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 16384)),
  check (published is null or (jsonb_typeof(published) = 'object' and octet_length(published::text) <= 16384))
);
alter table public.storefront_settings enable row level security;
revoke all on public.storefront_settings from anon;
grant select, insert, update on public.storefront_settings to authenticated;
grant all on public.storefront_settings to service_role;
drop policy if exists "owner reads storefront settings" on public.storefront_settings;
create policy "owner reads storefront settings" on public.storefront_settings for select to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
drop policy if exists "owner inserts storefront settings" on public.storefront_settings;
create policy "owner inserts storefront settings" on public.storefront_settings for insert to authenticated
  with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
drop policy if exists "owner updates storefront settings" on public.storefront_settings;
create policy "owner updates storefront settings" on public.storefront_settings for update to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
notify pgrst, 'reload schema';
commit;
