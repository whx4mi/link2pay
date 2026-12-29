const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { PGlite } = require('@electric-sql/pglite')
const STORE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const OWNER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', STOCK = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const UNIT = '11111111-1111-4111-8111-111111111111', PACK = '22222222-2222-4222-8222-222222222222'
let db
const migration = fs.readFileSync('scripts/migrations/017-convenience-inventory.sql', 'utf8')
before(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema auth to authenticated, service_role;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
    create table stores(id uuid primary key,owner_id uuid,name text,plan text default 'pro',pro_until timestamptz,suspended boolean default false);
    create table categories(id uuid primary key,store_id uuid);
    create table products(id uuid primary key default gen_random_uuid(),store_id uuid references stores(id),name text not null,price numeric not null,active boolean default true,description text,image_url text,category_id uuid,sold_out boolean default false);
    create table orders(id text primary key,store_id uuid references stores(id),items jsonb not null,status text default 'pending',fulfillment text,source text,delivery_status text default 'recebido',pay_on_delivery boolean default true,paid_at timestamptz,delivered_at timestamptz,delivered_by text);
    create table order_events(order_id text references orders(id),status text,"by" text);
    grant select on stores to authenticated;`)
  await db.exec(migration)
})
after(async () => { await db?.close() })
beforeEach(async () => {
  await db.exec(`reset role; select set_config('request.jwt.claim.role','service_role',false);
    truncate order_events,inventory_reservations,orders,products,inventory_stocks,stores cascade;
    insert into stores(id,owner_id,name) values('${STORE}','${OWNER}','Loja A'),('${OTHER}',gen_random_uuid(),'Loja B');
    insert into inventory_stocks(id,store_id,name,on_hand) values('${STOCK}','${STORE}','Refrigerante 350 ml',12);
    insert into products(id,store_id,name,price,inventory_stock_id,units_per_item,presentation) values
      ('${UNIT}','${STORE}','Refrigerante',5,'${STOCK}',1,'lata'),('${PACK}','${STORE}','Refrigerante',25,'${STOCK}',6,'pack');`)
})
async function order(id, product = PACK, quantity = 1, overrides = {}) {
  const { pay = true, fulfillment = 'delivery', store = STORE } = overrides
  return db.query('insert into orders(id,store_id,items,pay_on_delivery,fulfillment,source) values($1,$2,$3,$4,$5,$6) returning *', [id,store,JSON.stringify([{ product_id: product, quantity, unit_price: product === PACK ? 25 : 5, name: 'Teste' }]),pay,fulfillment,'selfservice'])
}
const stock = async () => (await db.query('select on_hand,reserved from inventory_stocks where id=$1',[STOCK])).rows[0]
const action = async (id, name, reason = null, storeId = STORE) => {
  if(name==='advance')name='advance:'+((await db.query('select delivery_status from orders where id=$1',[id])).rows[0]?.delivery_status||'recebido')
  return db.query('select * from act_on_store_order($1,$2,$3,$4)',[storeId,id,name,reason])
}

test('migração é reaplicável e unidade/pack compartilham reserva em unidades-base', async () => {
  await db.exec(migration)
  await order('pack'); await order('unit',UNIT,2)
  assert.deepEqual(await stock(), { on_hand:12,reserved:8 })
  assert.equal((await db.query("select acceptance_status from orders where id='pack'")).rows[0].acceptance_status,'pending')
})
test('falta de saldo reverte todo o pedido e duas tentativas não excedem o saldo', async () => {
  const results = await Promise.allSettled([order('first',PACK,2),order('second',PACK,2)])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  assert.deepEqual(await stock(),{on_hand:12,reserved:12})
  assert.equal((await db.query('select count(*)::int as n from orders')).rows[0].n,1)
})
test('reserva soma apresentações no mesmo carrinho e não deixa saldo parcial', async () => {
  await assert.rejects(db.query('insert into orders(id,store_id,items,source) values($1,$2,$3,$4)',['mixed',STORE,JSON.stringify([{product_id:PACK,quantity:2,unit_price:25},{product_id:UNIT,quantity:1,unit_price:5}]),'selfservice']),/Estoque insuficiente/)
  assert.deepEqual(await stock(),{on_hand:12,reserved:0})
})
test('recusa é idempotente, registra motivo e libera reserva uma vez', async () => {
  await order('reject'); await action('reject','reject','Sem entrega disponível'); await action('reject','reject','Sem entrega disponível')
  assert.deepEqual(await stock(),{on_hand:12,reserved:0})
  await assert.rejects(action('reject','accept'),/encerrado/)
  assert.equal((await db.query("select count(*)::int as n from order_events where order_id='reject'")).rows[0].n,1)
})
test('aceite é obrigatório e retirada passa por confirmação; conclusão baixa uma vez', async () => {
  await order('pickup',PACK,1,{fulfillment:'pickup'})
  await assert.rejects(action('pickup','advance'),/Aceite/)
  await action('pickup','accept'); await action('pickup','accept')
  assert.deepEqual(await stock(),{on_hand:12,reserved:6})
  await action('pickup','advance'); await action('pickup','advance')
  assert.deepEqual(await stock(),{on_hand:6,reserved:0})
  const row=(await db.query("select * from orders where id='pickup'")).rows[0]
  assert.equal(row.status,'paid');assert.equal(row.delivery_status,'retirado')
  await assert.rejects(action('pickup','cancel','Mudei de ideia'),/concluído/)
  assert.deepEqual(await stock(),{on_hand:6,reserved:0})
})
test('pagamento on-line precisa confirmar antes do aceite; recusa paga sinaliza estorno', async () => {
  await order('online',PACK,1,{pay:false})
  await assert.rejects(action('online','accept'),/pagamento/)
  await db.exec("update orders set status='paid' where id='online'")
  await action('online','reject','Não conseguimos atender')
  const row=(await db.query("select * from orders where id='online'")).rows[0]
  assert.equal(row.status,'paid');assert.equal(row.refund_required,true)
  assert.deepEqual(await stock(),{on_hand:12,reserved:0})
})
test('cron com leitura antiga não expira COD já aceito e itens reservados não podem ser trocados',async()=>{
  await order('accepted');await action('accepted','accept')
  await db.exec("update orders set status='expired' where id='accepted'")
  assert.equal((await db.query("select status from orders where id='accepted'")).rows[0].status,'pending')
  await assert.rejects(db.exec("update orders set items='[]'::jsonb where id='accepted'"),/imutáveis/)
  assert.deepEqual(await stock(),{on_hand:12,reserved:6})
})
test('dois avanços sobre a mesma etapa não pulam o preparo',async()=>{
  await order('duplicate');await action('duplicate','accept')
  await action('duplicate','advance:confirmado')
  await assert.rejects(action('duplicate','advance:confirmado'),/outra tela/)
  assert.equal((await db.query("select delivery_status from orders where id='duplicate'")).rows[0].delivery_status,'em_separacao')
})
test('expiração libera reserva; aprovação tardia não reabre nem vende o saldo novamente', async () => {
  await order('late',PACK,1,{pay:false})
  await db.exec("update orders set status='expired' where id='late'")
  await order('new',PACK,2)
  await db.exec("update orders set status='paid' where id='late'")
  const row=(await db.query("select * from orders where id='late'")).rows[0]
  assert.equal(row.refund_required,true);assert.equal(row.delivery_status,'cancelado');assert.equal(row.acceptance_status,'rejected')
  assert.deepEqual(await stock(),{on_hand:12,reserved:12})
})
test('ajuste concorrente exige revisão atual e não permite saldo abaixo das reservas', async () => {
  await order('reserved')
  await assert.rejects(db.query('select save_catalog_product($1,$2,$3)',[STORE,UNIT,{inventory_stock_id:STOCK,stock_on_hand:10,stock_revision:0}]),/estoque mudou/)
  await assert.rejects(db.query('select save_catalog_product($1,$2,$3)',[STORE,UNIT,{inventory_stock_id:STOCK,stock_on_hand:5,stock_revision:1}]),/menor/)
  await db.query('select save_catalog_product($1,$2,$3)',[STORE,UNIT,{inventory_stock_id:STOCK,stock_on_hand:20,stock_revision:1}])
  assert.deepEqual(await stock(),{on_hand:20,reserved:6})
})
test('produto, estoque, categoria e pedido não podem atravessar lojas', async () => {
  await assert.rejects(order('cross',UNIT,1,{store:OTHER}),/indisponível/)
  await assert.rejects(db.query('select save_catalog_product($1,$2,$3)',[OTHER,null,{name:'Outro',price:2,inventory_stock_id:STOCK,stock_enabled:true}]),/pertence/)
  await order('owned')
  await assert.rejects(action('owned','accept',null,OTHER),/não encontrado/)
})
test('cadastro cria estoque atomicamente e uma apresentação pode reutilizar o saldo existente',async()=>{
 const created=await db.query('select save_catalog_product($1,$2,$3) as id',[STORE,null,{name:'Gelo 5 kg',price:12,presentation:'saco',volume:'5 kg',units_per_item:1,stock_enabled:true,inventory_stock_id:null,stock_on_hand:8}])
 const product=(await db.query('select * from products where id=$1',[created.rows[0].id])).rows[0]
 assert.ok(product.inventory_stock_id);assert.equal(product.volume,'5 kg')
 assert.equal((await db.query('select on_hand from inventory_stocks where id=$1',[product.inventory_stock_id])).rows[0].on_hand,8)
 const linked=await db.query('select save_catalog_product($1,$2,$3) as id',[STORE,null,{name:'Caixa de bebidas',price:100,presentation:'caixa',units_per_item:12,stock_enabled:true,inventory_stock_id:STOCK}])
 assert.equal((await db.query('select inventory_stock_id from products where id=$1',[linked.rows[0].id])).rows[0].inventory_stock_id,STOCK)
 assert.equal((await db.query('select count(*)::int as n from inventory_stocks')).rows[0].n,2)
})
test('RLS isola saldos; cliente não escreve reservas nem chama ações de outra loja', async () => {
  await db.exec(`select set_config('request.jwt.claim.sub','${OWNER}',false); select set_config('request.jwt.claim.role','authenticated',false); set role authenticated;`)
  assert.equal((await db.query('select count(*)::int as n from inventory_stocks')).rows[0].n,1)
  await assert.rejects(db.exec('update inventory_stocks set on_hand=99'),/permission denied/)
  await assert.rejects(db.exec('select * from inventory_reservations'),/permission denied/)
  await assert.rejects(action('missing','accept',null,OTHER),/autorizada/)
  await db.exec('reset role; set role anon;')
  await assert.rejects(action('missing','accept'),/permission denied/)
})
