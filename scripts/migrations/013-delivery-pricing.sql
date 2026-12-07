-- Aplicar antes de publicar o código. Não altera as regras de acesso/RLS.
-- NULL mantém o comportamento existente: entrega sem taxa/configuração de áreas.
begin;
alter table public.stores add column if not exists delivery_settings jsonb;
alter table public.orders
  add column if not exists delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  add column if not exists delivery_zone text,
  add column if not exists delivery_estimate_min integer,
  add column if not exists delivery_estimate_max integer;
commit;
