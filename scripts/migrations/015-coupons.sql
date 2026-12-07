-- Desconto por loja. O checkout revalida código/valor no servidor, sem expor a lista pública.
begin;
alter table public.orders add column if not exists coupon_code text;
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_-]{3,32}$'),
  discount_type text not null check (discount_type in ('fixed', 'percentage')),
  value numeric(12,2) not null check (value > 0 and value <= 100000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (store_id, code),
  check (discount_type <> 'percentage' or value <= 100)
);
alter table public.coupons enable row level security;
revoke all on public.coupons from anon;
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
drop policy if exists "owner manages coupons" on public.coupons;
create policy "owner manages coupons" on public.coupons for all to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
notify pgrst, 'reload schema';
commit;
