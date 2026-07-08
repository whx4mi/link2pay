-- Fase 8.3 — Métricas precisas: histórico de eventos de assinatura.
-- Dá lastro real a MRR / churn / conversão (em vez de heurística de snapshot).

create table if not exists subscription_events (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  type       text not null check (type in (
    'trial_started','subscribed','renewed','payment_avulso',
    'expired','cancelled','access_granted','access_revoked',
    'suspended','unsuspended'
  )),
  amount     numeric(10,2),          -- valor cobrado, quando aplicável
  meta       jsonb,
  created_at timestamptz not null default now()
);

alter table subscription_events enable row level security; -- sem policy: só service_role

create index if not exists sub_events_store_idx on subscription_events (store_id, created_at desc);
create index if not exists sub_events_type_idx  on subscription_events (type, created_at desc);

-- Backfill: marca o início de trial de cada loja existente (usa created_at real).
-- Idempotente: só insere se a loja ainda não tem um trial_started.
insert into subscription_events (store_id, type, created_at)
select s.id, 'trial_started', s.created_at
from stores s
where not exists (
  select 1 from subscription_events e
  where e.store_id = s.id and e.type = 'trial_started'
);

-- Backfill: para lojas que JÁ têm assinatura MP ativa, registra um 'subscribed'
-- (timestamp aproximado = created_at). Idempotente.
insert into subscription_events (store_id, type, amount, created_at, meta)
select s.id, 'subscribed', 29.90, s.created_at, '{"backfill": true}'::jsonb
from stores s
where s.mp_subscription_id is not null
and not exists (
  select 1 from subscription_events e
  where e.store_id = s.id and e.type = 'subscribed'
);
