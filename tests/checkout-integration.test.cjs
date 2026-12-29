const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

// Executa os handlers reais com banco, MP e e-mail em memória.
// Nenhuma credencial, conexão de produção ou pedido real é utilizado.
function harness() {
  const root = path.resolve(__dirname, '..'), cache = new Map()
  const state = { orders: [], preferences: [], allowed: true, open: true, rateError: null }
  state.store = { id: 'store-test', plan: 'pro', pro_until: '2099-01-01', suspended: false, selfservice_enabled: true, pay_on_delivery_enabled: true, open_amount_enabled: true, mp_access_token_enc: 'fake', delivery_settings: { enabled: true, minimum_order: 20, estimate_min: 20, estimate_max: 45, zones: [{ id: 'centro', name: 'Centro', fee: 4.5 }] } }
  state.products = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Refrigerante', price: 10, active: true, sold_out: false }]
  const db = {
    from: table => {
      let fields = '', filters = {}
      const q = {
        select: value => { fields = value; return q }, eq: (key, value) => { filters[key] = value; return q },
        maybeSingle: async () => {
          if (table === 'coupons') return { data: state.coupons?.find(c => Object.entries(filters).every(([key, value]) => c[key] === value)) ?? null, error: state.couponError ?? null }
          if (table === 'storefront_settings') return { data: state.themeRow ?? null, error: state.themeError ?? null }
          const optional = table === 'stores' ? 'delivery_settings' : 'delivery_fee'
          if (state.legacy && fields.includes(optional)) return { data: null, error: { code: '42703', message: `column ${table}.${optional} does not exist` } }
          return { data: table === 'orders' ? state.orders[0] : state.store, error: table === 'orders' ? state.orderError : state.storeError }
        },
        in: async () => ({ data: state.products }),
        order: () => q,
        then: resolve => resolve({ data: table === 'products' ? state.products : [], error: table === 'products' ? state.productError : state.eventsError }),
      }
      assert.ok(['stores', 'products', 'orders', 'order_events', 'categories', 'storefront_settings', 'coupons'].includes(table))
      return q
    },
    rpc: async () => ({ data: state.allowed, error: state.rateError }),
  }
  const stubs = {
    'next/server': { NextResponse: { json: (body, options) => Response.json(body, options) } },
    '@/lib/supabase/admin': { supabaseAdmin: () => { if (state.missingCredentials) throw new Error('Missing test config'); return db } },
    '@/lib/store': { hasAccess: s => !s.suspended && s.plan === 'pro', isStorePro: s => s.plan === 'pro' },
    '@/lib/hours': { isOpenNow: () => state.open, nextOpenLabel: () => null },
    '@/lib/email': { sendNewOrderEmail: async () => {} },
    '@/lib/crypto': { decrypt: () => 'TEST_ONLY' },
    '@/lib/storage': {
      saveOrder: async order => { if (state.saveError) throw state.saveError; state.orders.push({ ...order }) },
      attachOrderPayment: async (id, fields) => { if (state.attachError) throw state.attachError; Object.assign(state.orders.find(o => o.id === id), fields) },
      cancelUnpaidOrder: async id => { const order=state.orders.find(o=>o.id===id); if (order?.status==='pending') order.status='cancelled' },
    },
    uuid: { v4: () => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    mercadopago: {
      MercadoPagoConfig: class {},
      Preference: class { async create({ body }) { assert.ok(state.orders.some(o=>o.id===body.external_reference),'reservation precedes payment'); if(state.providerError) throw state.providerError; state.preferences.push(body); return { id: 'test-preference', init_point: 'https://example.test/pay' } } },
    },
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file)
    const mod = { exports: {} }
    cache.set(file, mod.exports)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const localRequire = id => {
      if (id in stubs) return stubs[id]
      if (id.startsWith('@/')) return load(path.join(root, id.slice(2) + '.ts'))
      return require(id)
    }
    vm.runInNewContext(code, { exports: mod.exports, module: mod, require: localRequire, console, Response, process: { env: { NEXT_PUBLIC_URL: 'https://example.test' } } }, { filename: file })
    return mod.exports
  }
  const route = load(path.join(root, 'app/api/public/checkout/route.ts'))
  const couponRoute = load(path.join(root, 'app/api/public/coupon/route.ts'))
  state.quote = async (patch = {}) => {
    const response = await couponRoute.POST({ json: async () => ({ slug: 'test', code: 'BEMVINDO', items: [{ id: state.products[0].id, quantity: 2 }], ...patch }), headers: new Headers() })
    return { status: response.status, body: await response.json() }
  }
  const orderRoute = load(path.join(root, 'app/api/public/order/[id]/route.ts'))
  const storeRoute = load(path.join(root, 'app/api/public/store/[slug]/route.ts'))
  const checkout = load(path.join(root, 'lib/checkout.ts'))
  state.createOrder = input => checkout.createStoreOrder(state.store, input)
  state.getStore = () => storeRoute.GET({}, { params: Promise.resolve({ slug: 'test' }) })
  state.getOrder = () => orderRoute.GET({}, { params: Promise.resolve({ id: 'test' }) })
  state.post = async patch => {
    const body = { slug: 'test', customer_name: 'Cliente teste', items: [{ id: state.products[0].id, quantity: 2 }], fulfillment: 'delivery', address: 'Rua de teste, 10', delivery_zone_id: 'centro', pay_on_delivery: true, pay_method: 'pix', ...patch }
    const response = await route.POST({ json: async () => body, headers: new Headers() })
    return { status: response.status, body: await response.json() }
  }
  return state
}

test('checkout persiste frete/área/prazo reais e ignora a taxa forjada do cliente', async () => {
  const h = harness(), response = await h.post({ delivery_fee: 0.01, expected_total: 24.5 })
  assert.equal(response.status, 200)
  assert.equal(h.orders[0].delivery_fee, 4.5)
  assert.equal(h.orders[0].delivery_zone, 'Centro')
  assert.equal(h.orders[0].delivery_estimate_max, 45)
  assert.equal(h.orders[0].total, 24.5)
  assert.equal(h.orders[0].status, 'pending')
  assert.equal(h.preferences.length, 0)
})

test('checkout online envia ao MP o mesmo total salvo, com linha de entrega', async () => {
  const h = harness()
  assert.equal((await h.post({ pay_on_delivery: false, expected_total: 24.5 })).status, 200)
  const items = h.preferences[0].items
  assert.equal(items.find(i => i.id === 'delivery-fee').unit_price, 4.5)
  assert.equal(items.reduce((s, i) => s + Math.round(i.unit_price * 100) * i.quantity, 0), Math.round(h.orders[0].total * 100))
})

test('reserva recusada pelo banco não emite preferência; falha de provedor libera pedido pendente', async () => {
  const stock = harness(); stock.saveError={code:'P0001',message:'Estoque insuficiente'}
  assert.equal((await stock.post({pay_on_delivery:false})).status,409)
  assert.equal(stock.orders.length,0);assert.equal(stock.preferences.length,0)
  const provider=harness();provider.providerError=new Error('Simulated offline provider')
  assert.equal((await provider.post({pay_on_delivery:false})).status,500)
  assert.equal(provider.orders[0].status,'cancelled')
  assert.equal(provider.preferences.length,0)
})

test('retirada e entrega legada não cobram frete; valor aberto não cria entrega', async () => {
  const h = harness()
  assert.equal((await h.post({ fulfillment: 'pickup', items: [{ id: h.products[0].id, quantity: 1 }] })).status, 200)
  assert.equal(h.orders[0].total, 10)
  assert.equal(h.orders[0].delivery_zone, null)
  h.store.delivery_settings = null
  assert.equal((await h.post({ delivery_zone_id: undefined })).status, 200)
  assert.equal(h.orders[1].total, 20)
  assert.equal((await h.post({ open_amount: 5, pay_on_delivery: false })).status, 200)
  assert.equal(h.orders[2].fulfillment, null)
  assert.equal(h.orders[2].total, 5)
})

test('mínimo, região inválida, preço desatualizado, modo ausente e troco insuficiente não criam pedidos', async () => {
  const h = harness()
  for (const patch of [
    { items: [{ id: h.products[0].id, quantity: 1 }] }, { delivery_zone_id: 'forjada' },
    { delivery_zone_id: undefined }, { fulfillment: undefined }, { expected_total: 20 },
    { pay_method: 'dinheiro', change_for: 20 }, { open_amount: 5 },
  ]) assert.ok([400, 409].includes((await h.post(patch)).status))
  assert.equal(h.orders.length, 0)
  assert.equal(h.preferences.length, 0)
})

test('indisponibilidade do limite, loja fechada e configuração inválida falham sem criar cobrança', async () => {
  const h = harness()
  h.open = false
  assert.equal((await h.post()).status, 403)
  h.open = true; h.allowed = false
  assert.equal((await h.post()).status, 429)
  h.allowed = true; h.store.delivery_settings.zones = []
  assert.equal((await h.post()).status, 503)
  assert.equal(h.orders.length, 0)
  assert.equal(h.preferences.length, 0)
})

test('rastreio distingue falha transitória de pedido inexistente e retorna o frete sem cache', async () => {
  const h = harness()
  assert.equal((await h.getOrder()).status, 404)
  h.orderError = { message: 'teste indisponibilidade' }
  assert.equal((await h.getOrder()).status, 503)
  h.orderError = null
  await h.post()
  h.eventsError = { message: 'teste indisponibilidade' }
  assert.equal((await h.getOrder()).status, 503)
  h.eventsError = null
  const response = await h.getOrder()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.equal((await response.json()).delivery_fee, 4.5)
})

test('loja existente em schema sem 013 abre catálogo, cria pedido legado e permite rastreio', async () => {
  const h = harness()
  h.legacy = true; delete h.store.delivery_settings
  const response = await h.getStore(), storefront = await response.json()
  assert.equal(response.status, 200)
  assert.equal(storefront.store.delivery_pricing_available, false)
  assert.equal(storefront.store.delivery_settings.enabled, false)
  assert.equal(storefront.products.length, 1)
  assert.equal(Object.hasOwn(storefront.store, 'mp_access_token_enc'), false)
  assert.equal((await h.post({ expected_total: 20 })).status, 200)
  assert.equal(Object.hasOwn(h.orders[0], 'delivery_fee'), false)
  assert.equal((await h.getOrder()).status, 200)
})

test('fallback não converte falhas de autenticação, banco ou catálogo em loja inexistente/vazia', async () => {
  const h = harness()
  h.storeError = { code: '42501', message: 'permission denied for delivery_settings' }
  assert.equal((await h.getStore()).status, 503)
  h.storeError = { code: '42703', message: 'column stores.name does not exist' }
  assert.equal((await h.getStore()).status, 503)
  h.storeError = null; h.productError = { code: 'TEST', message: 'temporary failure' }
  assert.equal((await h.getStore()).status, 503)
  h.productError = null; h.store = null
  assert.equal((await h.getStore()).status, 404)
  h.missingCredentials = true
  assert.equal((await h.getStore()).status, 503)
})

test('schema atual preserva frete e schema antigo nunca cria preferência com frete não persistível', async () => {
  const h = harness()
  const response = await h.getStore()
  assert.equal(response.status, 200)
  assert.equal((await response.json()).store.delivery_settings.zones[0].fee, 4.5)
  delete h.store.delivery_settings
  await assert.rejects(h.createOrder({ customer_name: 'Teste', items: [{ name: 'Produto', quantity: 1, unit_price: 20 }], fulfillment: 'delivery', delivery_fee: 5 }), /configurações/)
  assert.equal(h.preferences.length, 0)
  assert.equal(h.orders.length, 0)
})

test('cupom percentual é cotado pelo catálogo e total do MP coincide com o pedido e frete', async () => {
  const h = harness()
  h.coupons = [{ store_id: h.store.id, code: 'BEMVINDO', discount_type: 'percentage', value: 12.5, active: true }]
  const quote = await h.quote({ code: ' bemvindo ', discount: 20 })
  assert.equal(quote.status, 200)
  assert.equal(quote.body.discount, 2.5)
  assert.equal(quote.body.subtotal, 20)
  const res = await h.post({ coupon_code: 'bemvindo', discount: 20, expected_total: 22, pay_on_delivery: false })
  assert.equal(res.status, 200)
  assert.equal(h.orders[0].discount, 2.5)
  assert.equal(h.orders[0].coupon_code, 'BEMVINDO')
  assert.equal(h.orders[0].total, 22)
  assert.equal(h.orders[0].delivery_fee, 4.5)
  assert.equal(h.preferences[0].items.reduce((sum, i) => sum + Math.round(i.unit_price * 100) * i.quantity, 0), 2200)
})

test('cupom fixo na retirada e pagamento na entrega usa desconto real; valor aberto recusa cupons', async () => {
  const h = harness()
  h.coupons = [{ store_id: h.store.id, code: 'BEMVINDO', discount_type: 'fixed', value: 5, active: true }]
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', fulfillment: 'pickup', expected_total: 15, pay_method: 'dinheiro', change_for: 15 })).status, 200)
  assert.equal(h.orders[0].total, 15)
  assert.equal(h.orders[0].delivery_fee, 0)
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', open_amount: 30, pay_on_delivery: false })).status, 400)
  assert.equal(h.preferences.length, 0)
})

test('cupom alheio/desativado, tabela ausente e cotação desatualizada não criam cobrança', async () => {
  const h = harness()
  h.coupons = [{ store_id: 'outra-loja', code: 'BEMVINDO', discount_type: 'fixed', value: 5, active: true }]
  assert.equal((await h.quote()).status, 400)
  assert.equal((await h.post({ coupon_code: 'BEMVINDO' })).status, 400)
  h.coupons[0].store_id = h.store.id; h.coupons[0].active = false
  assert.equal((await h.post({ coupon_code: 'BEMVINDO' })).status, 400)
  h.coupons[0].active = true
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', expected_total: 24.5 })).status, 409)
  h.couponError = { code: '42P01', message: 'relation public.coupons does not exist' }
  assert.equal((await h.quote()).status, 503)
  assert.equal((await h.post({ coupon_code: 'BEMVINDO' })).status, 503)
  assert.equal(h.orders.length, 0)
  assert.equal(h.preferences.length, 0)
  // Checkout existente continua funcionando sem consultar a tabela de cupons.
  assert.equal((await h.post({ expected_total: 24.5 })).status, 200)
  assert.equal(Object.hasOwn(h.orders[0], 'coupon_code'), false)
})

test('cupom não cobre frete, não gera total zero e é recalculado quando o lojista altera o desconto', async () => {
  const h = harness()
  h.coupons = [{ store_id: h.store.id, code: 'BEMVINDO', discount_type: 'fixed', value: 50, active: true }]
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', fulfillment: 'pickup', pay_on_delivery: false })).status, 400)
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', expected_total: 4.5 })).status, 200)
  assert.equal(h.orders[0].discount, 20)
  h.coupons[0].value = 5
  assert.equal((await h.quote()).body.discount, 5)
  h.coupons[0].value = 3
  assert.equal((await h.post({ coupon_code: 'BEMVINDO', expected_total: 19.5, pay_on_delivery: false })).status, 409)
  assert.equal(h.preferences.length, 0)
})
