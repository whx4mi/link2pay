-- Apply on the Link2Pay database before deploying the new application.
-- No price/trial changes. Existing products remain without stock control.
begin;

create table if not exists public.inventory_stocks (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  on_hand integer not null default 0 check (on_hand between 0 and 100000000),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= on_hand),
  revision integer not null default 0,
  unique (id, store_id)
);
alter table public.inventory_stocks enable row level security;
create index if not exists inventory_stocks_store_idx on public.inventory_stocks(store_id, name);
drop policy if exists inventory_owner_read on public.inventory_stocks;
create policy inventory_owner_read on public.inventory_stocks for select to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));
revoke all on public.inventory_stocks from anon, authenticated;
grant select on public.inventory_stocks to authenticated;
grant all on public.inventory_stocks to service_role;

alter table public.products
  add column if not exists presentation text not null default 'unidade',
  add column if not exists volume text,
  add column if not exists sku text,
  add column if not exists units_per_item integer not null default 1 check (units_per_item between 1 and 10000),
  add column if not exists inventory_stock_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_inventory_store_fk') then
    alter table public.products add constraint products_inventory_store_fk
      foreign key (inventory_stock_id, store_id) references public.inventory_stocks(id, store_id);
  end if;
end $$;
create index if not exists products_inventory_stock_idx on public.products(inventory_stock_id);

alter table public.orders
  add column if not exists acceptance_status text not null default 'not_required'
    check (acceptance_status in ('not_required', 'pending', 'accepted', 'rejected')),
  add column if not exists accepted_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists refund_required boolean not null default false;

create table if not exists public.inventory_reservations (
  order_id text not null references public.orders(id) on delete restrict,
  stock_id uuid not null references public.inventory_stocks(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  state text not null default 'reserved' check (state in ('reserved', 'committed', 'released')),
  primary key (order_id, stock_id)
);
alter table public.inventory_reservations enable row level security;
revoke all on public.inventory_reservations from anon, authenticated;
grant all on public.inventory_reservations to service_role;
create index if not exists inventory_reservations_stock_idx on public.inventory_reservations(stock_id);

-- Only this function may change stock from the merchant API. Revisions prevent
-- overwriting a count after another checkout or adjustment changed it.
create or replace function public.save_catalog_product(p_store_id uuid, p_product_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_stock uuid; v_current public.inventory_stocks; v_product public.products;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not exists
    (select 1 from public.stores where id = p_store_id and owner_id = auth.uid()
      and not coalesce(suspended, false) and plan = 'pro' and (pro_until is null or pro_until > now())) then
    raise exception 'Loja não autorizada' using errcode = '42501';
  end if;
  if p_data ? 'price' and ((p_data->>'price')::numeric < 0 or (p_data->>'price')::numeric > 100000) then
    raise exception 'Preço inválido' using errcode = 'P0001';
  end if;
  if p_data ? 'presentation' and p_data->>'presentation' not in ('unidade','lata','garrafa','pack','fardo','caixa','saco') then
    raise exception 'Apresentação inválida' using errcode = 'P0001';
  end if;
  if p_product_id is not null then
    select * into v_product from public.products where id = p_product_id and store_id = p_store_id for update;
    if not found then raise exception 'Produto não encontrado nesta loja' using errcode = 'P0002'; end if;
    v_id := p_product_id;
  else
    v_id := gen_random_uuid();
    insert into public.products(id, store_id, name, price) values
      (v_id, p_store_id, p_data->>'name', (p_data->>'price')::numeric);
  end if;
  if p_data ? 'inventory_stock_id' then
    v_stock := nullif(p_data->>'inventory_stock_id', '')::uuid;
    if (p_data->>'stock_enabled')::boolean and v_stock is null then
      insert into public.inventory_stocks(store_id, name, on_hand)
        values (p_store_id, coalesce(nullif(p_data->>'stock_name', ''), p_data->>'name'), coalesce((p_data->>'stock_on_hand')::integer, 0))
        returning id into v_stock;
    elsif v_stock is not null then
      select * into v_current from public.inventory_stocks where id = v_stock and store_id = p_store_id for update;
      if not found then raise exception 'Estoque não pertence a esta loja' using errcode = '42501'; end if;
      if p_data ? 'stock_on_hand' then
        if (p_data->>'stock_revision')::integer is distinct from v_current.revision then
          raise exception 'O estoque mudou. Recarregue antes de ajustar.' using errcode = 'P0001';
        end if;
        if (p_data->>'stock_on_hand')::integer < v_current.reserved then
          raise exception 'O saldo não pode ser menor que a quantidade reservada.' using errcode = 'P0001';
        end if;
        update public.inventory_stocks set on_hand = (p_data->>'stock_on_hand')::integer, revision = revision + 1 where id = v_stock;
      end if;
    end if;
  else v_stock := v_product.inventory_stock_id;
  end if;
  if p_data ? 'category_id' and p_data->>'category_id' is not null and not exists
    (select 1 from public.categories where id = (p_data->>'category_id')::uuid and store_id = p_store_id) then
    raise exception 'Categoria não pertence a esta loja' using errcode = '42501';
  end if;
  update public.products set
    name = case when p_data ? 'name' then p_data->>'name' else name end,
    price = case when p_data ? 'price' then (p_data->>'price')::numeric else price end,
    description = case when p_data ? 'description' then p_data->>'description' else description end,
    image_url = case when p_data ? 'image_url' then p_data->>'image_url' else image_url end,
    category_id = case when p_data ? 'category_id' then (p_data->>'category_id')::uuid else category_id end,
    sold_out = case when p_data ? 'sold_out' then (p_data->>'sold_out')::boolean else sold_out end,
    presentation = coalesce(p_data->>'presentation', presentation),
    volume = case when p_data ? 'volume' then p_data->>'volume' else volume end,
    sku = case when p_data ? 'sku' then p_data->>'sku' else sku end,
    units_per_item = coalesce((p_data->>'units_per_item')::integer, units_per_item),
    inventory_stock_id = v_stock
    where id = v_id and store_id = p_store_id;
  return v_id;
end $$;
revoke all on function public.save_catalog_product(uuid, uuid, jsonb) from public, anon;
grant execute on function public.save_catalog_product(uuid, uuid, jsonb) to authenticated, service_role;

create or replace function public.initialize_order_acceptance()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.fulfillment is not null then new.acceptance_status := 'pending'; end if;
  return new;
end $$;
drop trigger if exists initialize_order_acceptance on public.orders;
create trigger initialize_order_acceptance before insert on public.orders
  for each row execute function public.initialize_order_acceptance();

create or replace function public.reserve_order_inventory()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_line jsonb; v_product public.products; v_needed record; v_stock public.inventory_stocks;
begin
  -- Lock products first, in a fixed order, then their shared stocks. All stock
  -- changes happen in the same transaction as the order: no partial reservation.
  perform p.id from public.products p where p.id in
    (select (x->>'product_id')::uuid from jsonb_array_elements(new.items::jsonb) x where x->>'product_id' is not null)
    order by p.id for update;
  for v_line in select * from jsonb_array_elements(new.items::jsonb) loop
    if v_line->>'product_id' is null then continue; end if;
    select * into v_product from public.products where id = (v_line->>'product_id')::uuid and store_id = new.store_id;
    if not found or not v_product.active or coalesce(v_product.sold_out, false) then
      raise exception 'Produto indisponível. Revise o carrinho.' using errcode = 'P0001';
    end if;
    if (v_line->>'quantity')::numeric <> trunc((v_line->>'quantity')::numeric) or (v_line->>'quantity')::numeric not between 1 and 999 then
      raise exception 'Quantidade inválida.' using errcode = 'P0001';
    end if;
    if new.source = 'selfservice' and (v_line->>'unit_price')::numeric <> v_product.price then
      raise exception 'O preço mudou. Revise o carrinho.' using errcode = 'P0001';
    end if;
  end loop;
  for v_needed in
    select p.inventory_stock_id as stock_id, sum((x->>'quantity')::integer * p.units_per_item)::integer as quantity
      from jsonb_array_elements(new.items::jsonb) x join public.products p on p.id = (x->>'product_id')::uuid
      where p.store_id = new.store_id and p.inventory_stock_id is not null
      group by p.inventory_stock_id order by p.inventory_stock_id
  loop
    select * into v_stock from public.inventory_stocks where id = v_needed.stock_id and store_id = new.store_id for update;
    if not found or v_stock.on_hand - v_stock.reserved < v_needed.quantity then
      raise exception 'Estoque insuficiente. Revise o carrinho.' using errcode = 'P0001';
    end if;
    update public.inventory_stocks set reserved = reserved + v_needed.quantity, revision = revision + 1 where id = v_stock.id;
    insert into public.inventory_reservations(order_id, stock_id, quantity) values (new.id, v_stock.id, v_needed.quantity);
  end loop;
  return new;
end $$;
drop trigger if exists reserve_order_inventory on public.orders;
create trigger reserve_order_inventory after insert on public.orders for each row execute function public.reserve_order_inventory();

create or replace function public.transition_order_inventory()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_res record; v_release boolean; v_commit boolean;
begin
  -- The cron may have read the order just before acceptance. Check the locked
  -- current row too, so an accepted COD cannot expire in that race.
  if new.status = 'expired' and old.pay_on_delivery and old.fulfillment is not null
    and (old.acceptance_status = 'accepted' or old.delivery_status in ('confirmado', 'em_separacao', 'saiu_entrega', 'pronto_retirada')) then return null; end if;
  if new.items::jsonb is distinct from old.items::jsonb then
    raise exception 'Os itens de um pedido reservado são imutáveis.' using errcode = 'P0001';
  end if;
  if (old.delivery_status in ('cancelado', 'entregue', 'retirado') or old.status in ('expired', 'cancelled'))
    and new.delivery_status is distinct from old.delivery_status and new.status <> 'paid' then
    raise exception 'Pedido encerrado não pode reabrir.' using errcode = 'P0001';
  end if;
  -- Late online approval does not silently resurrect a rejected/expired order.
  if old.status in ('expired', 'cancelled') and new.status = 'paid' then
    new.refund_required := true;
    new.delivery_status := 'cancelado';
    new.acceptance_status := 'rejected';
    new.rejection_reason := coalesce(old.rejection_reason, 'Pagamento recebido após encerramento do pedido. Fale com a loja sobre o estorno.');
  end if;
  v_release := new.status in ('expired', 'cancelled') or new.acceptance_status = 'rejected' or new.delivery_status = 'cancelado';
  v_commit := not v_release and (new.delivery_status in ('entregue', 'retirado') or (new.fulfillment is null and new.status = 'paid'));
  if v_release and (old.status = 'paid' or new.status = 'paid') then new.refund_required := true; end if;
  if new.status = 'expired' and new.fulfillment is not null then
    new.delivery_status := 'cancelado'; new.acceptance_status := 'rejected';
    new.rejection_reason := coalesce(new.rejection_reason, 'Prazo de confirmação ou pagamento encerrado.');
  end if;
  if v_release or v_commit then
    for v_res in select * from public.inventory_reservations where order_id = new.id and state = 'reserved' order by stock_id for update loop
      perform 1 from public.inventory_stocks where id = v_res.stock_id for update;
      update public.inventory_stocks set reserved = reserved - v_res.quantity,
        on_hand = on_hand - case when v_commit then v_res.quantity else 0 end, revision = revision + 1 where id = v_res.stock_id;
      update public.inventory_reservations set state = case when v_commit then 'committed' else 'released' end
        where order_id = new.id and stock_id = v_res.stock_id;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists transition_order_inventory on public.orders;
create trigger transition_order_inventory before update on public.orders for each row execute function public.transition_order_inventory();

-- Compare-and-transition under a row lock; the operator cannot skip acceptance,
-- regress a completed order, settle online payments or cancel completed delivery.
create or replace function public.act_on_store_order(p_store_id uuid, p_order_id text, p_action text, p_reason text default null)
returns public.orders language plpgsql security definer set search_path = public, pg_temp as $$
declare v_order public.orders; v_target text;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not exists
    (select 1 from public.stores where id = p_store_id and owner_id = auth.uid()
      and not coalesce(suspended, false) and plan = 'pro' and (pro_until is null or pro_until > now())) then
    raise exception 'Loja não autorizada' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id and store_id = p_store_id for update;
  if not found then raise exception 'Pedido não encontrado' using errcode = 'P0002'; end if;
  if v_order.fulfillment is null then raise exception 'Pedido sem entrega ou retirada' using errcode = 'P0001'; end if;
  if p_action = 'accept' then
    if v_order.acceptance_status = 'accepted' then return v_order; end if;
    if v_order.acceptance_status <> 'pending' or v_order.status in ('cancelled', 'expired') then raise exception 'Pedido já encerrado' using errcode = 'P0001'; end if;
    if not coalesce(v_order.pay_on_delivery, false) and v_order.status <> 'paid' then raise exception 'Aguarde a confirmação do pagamento on-line.' using errcode = 'P0001'; end if;
    update public.orders set acceptance_status = 'accepted', accepted_at = now(), delivery_status = 'confirmado' where id = p_order_id returning * into v_order;
    v_target := 'confirmado';
  elsif p_action in ('reject', 'cancel') then
    if v_order.acceptance_status = 'rejected' then return v_order; end if;
    if v_order.delivery_status in ('entregue', 'retirado', 'saiu_entrega') then raise exception 'Pedido já em entrega ou concluído' using errcode = 'P0001'; end if;
    if p_action = 'reject' and v_order.acceptance_status <> 'pending' then raise exception 'O pedido já foi aceito' using errcode = 'P0001'; end if;
    if length(trim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'Informe o motivo da recusa ou cancelamento' using errcode = 'P0001'; end if;
    update public.orders set acceptance_status = 'rejected', rejection_reason = trim(p_reason), delivery_status = 'cancelado',
      status = case when status = 'paid' then 'paid' else 'cancelled' end where id = p_order_id returning * into v_order;
    v_target := 'cancelado';
  elsif p_action like 'advance:%' then
    if substring(p_action from 9) <> coalesce(v_order.delivery_status, 'recebido') then
      raise exception 'Pedido atualizado em outra tela. Atualize antes de avançar.' using errcode = 'P0001';
    end if;
    if v_order.acceptance_status not in ('accepted', 'not_required') or v_order.delivery_status = 'cancelado' or v_order.status in ('cancelled', 'expired') then raise exception 'Aceite o pedido antes de preparar' using errcode = 'P0001'; end if;
    v_target := case when v_order.fulfillment = 'pickup' then
      case coalesce(v_order.delivery_status, 'recebido') when 'recebido' then 'confirmado' when 'confirmado' then 'pronto_retirada' when 'pronto_retirada' then 'retirado' end
      else case coalesce(v_order.delivery_status, 'recebido') when 'recebido' then 'confirmado' when 'confirmado' then 'em_separacao' when 'em_separacao' then 'saiu_entrega' when 'saiu_entrega' then 'entregue' end end;
    if v_target is null then raise exception 'Pedido já concluído' using errcode = 'P0001'; end if;
    update public.orders set delivery_status = v_target,
      delivered_at = case when v_target in ('entregue', 'retirado') then now() else delivered_at end,
      delivered_by = case when v_target in ('entregue', 'retirado') then 'lojista' else delivered_by end,
      status = case when v_target in ('entregue', 'retirado') and pay_on_delivery and status = 'pending' then 'paid' else status end,
      paid_at = case when v_target in ('entregue', 'retirado') and pay_on_delivery and status = 'pending' then now() else paid_at end
      where id = p_order_id returning * into v_order;
  else raise exception 'Ação inválida' using errcode = 'P0001'; end if;
  insert into public.order_events(order_id, status, "by") values (p_order_id, v_target, 'lojista');
  return v_order;
end $$;
revoke all on function public.act_on_store_order(uuid, text, text, text) from public, anon;
grant execute on function public.act_on_store_order(uuid, text, text, text) to authenticated, service_role;
revoke all on function public.reserve_order_inventory(), public.transition_order_inventory(), public.initialize_order_acceptance() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
