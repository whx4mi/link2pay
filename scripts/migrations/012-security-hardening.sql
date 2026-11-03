-- Correções de segurança: idempotência transacional dos webhooks de cobrança
-- e limite distribuído para o checkout público.

create table if not exists billing_webhook_events (
  event_key   text primary key,
  store_id    uuid not null references stores(id) on delete cascade,
  event_type  text not null,
  processed_at timestamptz not null default now()
);

alter table billing_webhook_events enable row level security; -- somente service_role
create index if not exists billing_webhook_events_store_idx
  on billing_webhook_events (store_id, processed_at desc);

-- Reclama o evento, estende o acesso e grava o histórico na mesma transação.
-- Uma entrega repetida retorna false e não reaplica nenhum efeito.
create or replace function apply_billing_webhook_event(
  p_event_key text,
  p_store_id uuid,
  p_event_type text,
  p_subscription_id text,
  p_days integer,
  p_amount numeric,
  p_meta jsonb
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_until timestamptz;
  v_next_until timestamptz;
begin
  insert into billing_webhook_events (event_key, store_id, event_type)
  values (p_event_key, p_store_id, p_event_type)
  on conflict (event_key) do nothing;

  if not found then
    return false;
  end if;

  select pro_until into v_current_until
  from stores
  where id = p_store_id
  for update;

  if not found then
    raise exception 'store not found';
  end if;

  v_next_until := greatest(coalesce(v_current_until, now()), now())
    + make_interval(days => p_days);

  update stores
  set plan = 'pro',
      pro_until = v_next_until,
      mp_subscription_id = coalesce(p_subscription_id, mp_subscription_id)
  where id = p_store_id;

  insert into subscription_events (store_id, type, amount, meta)
  values (p_store_id, p_event_type, p_amount, coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('event_key', p_event_key));

  return true;
end;
$$;

revoke all on function apply_billing_webhook_event(text, uuid, text, text, integer, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function apply_billing_webhook_event(text, uuid, text, text, integer, numeric, jsonb)
  to service_role;

create table if not exists public_checkout_rate_limits (
  scope     text not null,
  bucket    timestamptz not null,
  attempts  integer not null default 0,
  primary key (scope, bucket)
);

alter table public_checkout_rate_limits enable row level security; -- somente service_role
create index if not exists public_checkout_rate_limits_bucket_idx
  on public_checkout_rate_limits (bucket);

create or replace function claim_public_checkout(
  p_store_id uuid,
  p_client_key text,
  p_store_limit integer,
  p_client_limit integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket timestamptz := date_trunc('minute', now());
  v_store_attempts integer;
  v_client_attempts integer;
begin
  if p_store_limit < 1 or p_client_limit < 1 or length(p_client_key) < 1 then
    return false;
  end if;

  delete from public_checkout_rate_limits where bucket < now() - interval '1 day';

  insert into public_checkout_rate_limits (scope, bucket, attempts)
  values ('store:' || p_store_id::text, v_bucket, 1)
  on conflict (scope, bucket) do update
    set attempts = public_checkout_rate_limits.attempts + 1
  returning attempts into v_store_attempts;

  insert into public_checkout_rate_limits (scope, bucket, attempts)
  values ('client:' || p_store_id::text || ':' || left(p_client_key, 128), v_bucket, 1)
  on conflict (scope, bucket) do update
    set attempts = public_checkout_rate_limits.attempts + 1
  returning attempts into v_client_attempts;

  return v_store_attempts <= p_store_limit and v_client_attempts <= p_client_limit;
end;
$$;

revoke all on function claim_public_checkout(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function claim_public_checkout(uuid, text, integer, integer)
  to service_role;
