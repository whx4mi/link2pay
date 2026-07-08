-- Fase 7.1 — Núcleo do delivery: ciclo de entrega persistido + eventos.
-- Fecha o ciclo do "pague na entrega" (que hoje fica 'pending' pra sempre).

-- 1. Novo segmento conveniência/distribuidora
alter table stores drop constraint if exists stores_segment_check;
alter table stores add constraint stores_segment_check
  check (segment in ('food','moda','servicos','conveniencia','outros'));

-- 2. Ciclo de entrega + pagamento no pedido
alter table orders
  add column if not exists delivery_status text not null default 'recebido'
    check (delivery_status in
      ('recebido','confirmado','em_separacao','saiu_entrega','entregue',
       'pronto_retirada','retirado','cancelado')),
  add column if not exists delivered_at   timestamptz,
  add column if not exists delivered_by   text check (delivered_by in ('cliente','lojista')),
  add column if not exists pay_method     text check (pay_method in ('pix','cartao','dinheiro')),
  add column if not exists change_for     numeric(10,2);  -- troco para X (só dinheiro)

-- 3. Histórico de status (timeline do cliente + operação)
create table if not exists order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   text not null references orders(id) on delete cascade,
  status     text not null,
  by         text,            -- 'cliente' | 'lojista' | 'sistema'
  note       text,
  created_at timestamptz not null default now()
);

alter table order_events enable row level security;

-- O dono da loja lê os eventos dos pedidos dele (para o painel de despacho).
drop policy if exists "store owner reads order events" on order_events;
create policy "store owner reads order events" on order_events
  for select using (
    exists (
      select 1 from orders o join stores s on s.id = o.store_id
      where o.id = order_events.order_id and s.owner_id = auth.uid()
    )
  );
-- Escrita: só service_role (rotas de despacho e confirmação pública).

create index if not exists order_events_order_idx on order_events (order_id, created_at);
create index if not exists orders_delivery_status_idx on orders (store_id, delivery_status);
