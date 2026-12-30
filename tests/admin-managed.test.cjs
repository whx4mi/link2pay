const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const P = '11111111-1111-4111-8111-111111111111', Q = '22222222-2222-4222-8222-222222222222'
const OWNER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

function harness() {
  const store = (id, name) => ({ id, owner_id: OWNER, name, slug: name, plan: 'pro', pro_until: '2099-01-01', suspended: false, selfservice_enabled: true, pay_on_delivery_enabled: true, mp_access_token_enc: 'PRIVATE', segment: 'outros' })
  const h = { admin: { id: OWNER, email: 'admin@example.test', role: 'owner' }, ownStore: store(B, 'own'), writes: 0, authCreates: 0, deletedUsers: [], invites: 0, recovery: 0, users: new Map(), sessionUpdates: [], authenticated: true, logs: [] }
  h.rows = { stores: [store(A, 'target'), h.ownStore], products: [{ id: P, store_id: A, name: 'Produto A', active: true, price: 10 }, { id: Q, store_id: B, name: 'Produto B', active: true, price: 99 }], categories: [{ id: Q, store_id: B, name: 'Categoria B' }], coupons: [], storefront_settings: [], orders: [], admin_audit_log: [], subscription_events: [], store_service_profiles: [] }
  const user = { id: OWNER, email: 'cliente@example.test', app_metadata: { link2pay_managed: true } }
  const db = {
    from(table) {
      let fields = '*', patch, mode = 'read', filters = {}, head = false, limit
      const q = {
        select(v, options) { fields = v; head = options?.head; return q },
        eq(k, v) { filters[k] = v; return q }, order() { return q }, limit(n) { limit = n; return q }, gte() { return q },
        insert(v) { mode = 'insert'; patch = v; return q }, update(v) { mode = 'update'; patch = v; return q }, delete() { mode = 'delete'; return q },
        maybeSingle: () => execute(true), single: () => execute(true), then: resolve => execute(false).then(resolve),
      }
      async function execute(single) {
        if ((h.missingProfile && table === 'store_service_profiles') || (h.auditError && table === 'admin_audit_log')) return { data: null, error: { code: '42P01', message: 'test unavailable' } }
        if (h.tableError === table) return { data: null, error: h.databaseError ?? { code: 'TEST', message: 'test unavailable' } }
        assert.ok(table in h.rows, table)
        const matches = r => Object.entries(filters).every(([k, v]) => r[k] === v)
        let rows = h.rows[table].filter(matches)
        if (mode === 'insert') { const row = { id: require('node:crypto').randomUUID(), ...patch }; h.rows[table].push(row); rows = [row]; h.writes++ }
        if (mode === 'update') { rows.forEach(r => Object.assign(r, patch)); h.writes += rows.length }
        if (mode === 'delete') { h.rows[table] = h.rows[table].filter(r => !matches(r)); h.writes += rows.length }
        const count = rows.length
        if (limit !== undefined) rows = rows.slice(0, limit)
        const data = rows.map(r => fields === '*' ? r : Object.fromEntries(fields.split(',').map(f => [f.trim(), r[f.trim()]])))
        return { data: head ? null : single ? data[0] ?? null : data, error: null, count }
      }
      return q
    },
    rpc: async (name, p) => {
      assert.equal(name, 'provision_managed_store')
      if (h.rpcError) return { data: null, error: h.rpcError }
      const id = require('node:crypto').randomUUID()
      h.rows.stores.push({ id, owner_id: p.p_owner_id, name: p.p_name, slug: p.p_slug })
      h.rows.store_service_profiles.push({ store_id: id, package: p.p_package, notes: p.p_notes })
      return { data: id, error: null }
    },
    auth: {
      getUser: async () => ({ data: { user: h.authenticated ? user : null }, error: null }),
      updateUser: async patch => { h.sessionUpdates.push(patch); return { data: { user }, error: null } },
      resetPasswordForEmail: async (email, options) => { h.recovery++; h.lastRedirect = options.redirectTo; return { error: h.mailError ?? null } },
      admin: {
        listUsers: async () => ({ data: { users: [] }, error: null }),
        createUser: async attrs => { h.authCreates++; h.lastUserAttrs = attrs; if (h.duplicateEmail) return { data: {}, error: { code: 'email_exists', status: 422 } }; const created = { ...user, id: require('node:crypto').randomUUID(), email: attrs.email }; h.users.set(created.id, created); return { data: { user: created }, error: null } },
        deleteUser: async id => { h.deletedUsers.push(id); h.users.delete(id); return { error: null } },
        getUserById: async () => ({ data: { user: { ...user, email_confirmed_at: h.confirmed ? '2026-12-07' : undefined } }, error: null }),
        inviteUserByEmail: async (email, options) => { h.invites++; h.lastRedirect = options.redirectTo; return { error: h.mailError ?? null } },
      },
    },
  }
  const stubs = {
    'next/server': { NextResponse: { json: (v, o) => Response.json(v, o) } },
    '@/lib/admin': { getAdminUser: async () => h.admin, hasRole: (a, min) => !!a && ({ owner: 3, ops: 2, suporte: 1 })[a.role] >= ({ owner: 3, ops: 2, suporte: 1 })[min] },
    '@/lib/store': { MONTHLY_PRICE_BRL: 29.90, TRIAL_DAYS: 60, getCurrentStore: async () => h.ownStore, hasAccess: s => !s.suspended && s.plan === 'pro', isStorePro: s => s.plan === 'pro', trialEndISO: () => '2099-01-01', slugify: s => s, uniqueSlug: async s => s },
    '@/lib/supabase/server': { supabaseServer: async () => db }, '@/lib/supabase/admin': { supabaseAdmin: () => db },
    '@/lib/crypto': { encrypt: () => 'ENCRYPTED_TEST' }, '@/lib/hours': { isOpenNow: () => true, nextOpenLabel: () => null },
  }
  const root = path.resolve(__dirname, '..'), cache = new Map()
  function load(file) {
    if (cache.has(file)) return cache.get(file)
    const mod = { exports: {} }; cache.set(file, mod.exports)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const localRequire = id => id in stubs ? stubs[id] : id.startsWith('@/') ? load(path.join(root, id.slice(2) + '.ts')) : id.startsWith('.') ? load(path.resolve(path.dirname(file), id)) : require(id)
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: localRequire, Response, URL, console: { ...console, error: (...args) => h.logs.push(args) }, process: { env: { NEXT_PUBLIC_URL: 'https://example.test' } } })
    return mod.exports
  }
  const manage = load(path.join(root, 'app/api/admin/stores/[id]/manage/[...path]/route.ts'))
  const onboard = load(path.join(root, 'app/api/admin/onboarding/route.ts'))
  const service = load(path.join(root, 'app/api/admin/stores/[id]/service/route.ts'))
  const password = load(path.join(root, 'app/api/auth/password/route.ts'))
  const ordinaryProducts = load(path.join(root, 'app/api/products/route.ts'))
  const access = load(path.join(root, 'app/api/admin/stores/route.ts'))
  const services = load(path.join(root, 'app/api/admin/services/route.ts'))
  const audit = load(path.join(root, 'app/api/admin/audit/route.ts'))
  const metrics = load(path.join(root, 'app/api/admin/metrics/route.ts'))
  const readiness = load(path.join(root, 'app/api/store/readiness/route.ts'))
  const orders = load(path.join(root, 'app/api/orders/route.ts'))
  async function response(result) { result = await result; return { status: result.status, body: await result.json() } }
  h.manage = (resource, method = 'GET', body = {}, target = A) => response(manage[method]({ method, url: `https://example.test/api/admin/stores/${target}/manage/${resource}`, json: async () => body, headers: new Headers() }, { params: Promise.resolve({ id: target, path: resource.split('/') }) }))
  h.create = body => response(onboard.POST({ json: async () => body }))
  h.service = (body, method = 'POST') => response(service[method]({ json: async () => body }, { params: Promise.resolve({ id: A }) }))
  h.password = value => response(password.POST({ json: async () => ({ password: value, user_id: A }) }))
  h.ordinaryProducts = () => response(ordinaryProducts.GET({ url: `https://example.test/api/products?store_id=${A}`, headers: new Headers({ 'x-store-id': A }) }))
  h.access = body => response(access.POST({ json: async () => body }))
  h.services = () => response(services.GET())
  h.audit = () => response(audit.GET())
  h.stores = () => response(access.GET())
  h.metrics = () => response(metrics.GET())
  h.readiness = () => response(readiness.GET({ url: `https://example.test/api/store/readiness?store_id=${A}`, headers: new Headers({ 'x-store-id': A }) }))
  h.orders = () => response(orders.GET({ url: 'https://example.test/api/orders', headers: new Headers() }))
  return h
}
const customer = () => ({ name: 'Loja assistida', email: ' Cliente@exemplo.test ', slug: 'loja-assistida', segment: 'outros', whatsapp: '', package: 'setup_support', setup_fee: 300, support_monthly_fee: 99.9, notes: 'Implantação combinada' })

test('cadastro assistido cria proprietário separado, sem senha nem convite; duplicata não altera conta existente', async () => {
  const h = harness()
  const result = await h.create(customer())
  assert.equal(result.status, 201)
  assert.equal(h.lastUserAttrs.email, 'cliente@exemplo.test')
  assert.equal(h.lastUserAttrs.email_confirm, false)
  assert.equal(Object.hasOwn(h.lastUserAttrs, 'password'), false)
  assert.equal(h.invites, 0)
  assert.notEqual(h.rows.stores.at(-1).owner_id, h.admin.id)
  h.duplicateEmail = true
  assert.equal((await h.create({ ...customer(), slug: 'outra-loja' })).status, 409)
  assert.equal(h.deletedUsers.length, 0)
})

test('falha transacional compensa só a conta nova; falta de migração/auditoria não cria contas', async () => {
  const h = harness()
  h.rpcError = { code: '23505' }
  assert.equal((await h.create(customer())).status, 409)
  assert.equal(h.deletedUsers.length, 1)
  assert.equal(h.users.size, 0)
  h.missingProfile = true
  assert.equal((await h.create(customer())).status, 503)
  assert.equal(h.authCreates, 1)
  h.missingProfile = false; h.auditError = true
  assert.equal((await h.create(customer())).status, 503)
  assert.equal(h.authCreates, 1)
})

test('suporte/usuário comum/revogação não provisionam nem gerenciam; auditoria indisponível bloqueia mudanças', async () => {
  const h = harness()
  for (const admin of [null, { ...h.admin, role: 'suporte' }]) {
    h.admin = admin
    assert.equal((await h.create(customer())).status, 403)
    assert.equal((await h.manage('products')).status, 403)
  }
  h.admin = { id: OWNER, email: 'ops@example.test', role: 'ops' }; h.auditError = true
  assert.equal((await h.manage(`products/${P}`, 'PATCH', { price: 1 })).status, 503)
  assert.equal(h.rows.products[0].price, 10)
  assert.equal(h.authCreates, 0)
})

test('gerenciamento fica na loja da URL, com catálogo/categoria/pedido isolados e sem segredos', async () => {
  const h = harness()
  const store = await h.manage('store')
  assert.equal(store.body.store.id, A)
  assert.equal(JSON.stringify(store).includes('PRIVATE'), false)
  assert.equal((await h.manage('products')).body.length, 1)
  assert.equal((await h.manage(`products/${Q}`, 'PATCH', { price: 1 })).status, 404)
  assert.equal((await h.manage(`products/${P}`, 'PATCH', { price: 12, store_id: B })).status, 200)
  assert.equal(h.rows.products[0].price, 12)
  assert.equal(h.rows.products[1].price, 99)
  assert.equal((await h.manage('products', 'POST', { name: 'Teste', price: 5, category_id: Q })).status, 400)
  assert.equal((await h.manage('store', 'POST', { name: 'Nova A', owner_id: 'forjado', plan: 'free', store_id: B })).status, 200)
  assert.equal(h.rows.stores[0].owner_id, OWNER)
  assert.equal(h.rows.stores[0].plan, 'pro')
  assert.equal(h.rows.stores[1].name, 'own')
  assert.equal((await h.manage('billing/subscribe', 'POST')).status, 404)
  assert.equal((await h.manage('create-link', 'POST')).status, 404)
  assert.ok(h.rows.admin_audit_log.some(r => r.action === 'management_change_requested' && r.target_store === A))
})

test('preparação administrativa não libera assinatura nem checkout de loja suspensa', async () => {
  const h = harness()
  h.rows.stores[0].suspended = true; h.rows.stores[0].plan = 'free'
  assert.equal((await h.manage('products', 'POST', { name: 'Produto preparado', price: 2, description: 'Preparação' })).status, 200)
  assert.equal(h.rows.stores[0].suspended, true)
  assert.equal(h.rows.stores[0].plan, 'free')
  assert.equal((await h.service({ action: 'deliver' })).status, 400)
  assert.equal(h.invites, 0)
})

test('rotas comuns preservam a loja da sessão e ignoram alvo de gerenciamento forjado', async () => {
  const h = harness()
  h.admin = null
  const result = await h.ordinaryProducts()
  assert.equal(result.status, 200)
  assert.equal(result.body.length, 1)
  assert.equal(result.body[0].store_id, B)
  h.ownStore = null
  assert.equal((await h.ordinaryProducts()).status, 401)
})

test('entrega exige loja pronta e envia convite ao proprietário, sem expor token; reenvio usa recuperação após ativação', async () => {
  const h = harness()
  h.rows.stores[0].selfservice_enabled = false
  assert.equal((await h.service({ action: 'deliver' })).status, 400)
  h.rows.stores[0].selfservice_enabled = true
  assert.equal((await h.service({ action: 'deliver' })).status, 200)
  assert.equal(h.invites, 1)
  assert.equal(h.lastRedirect, 'https://example.test/definir-senha')
  assert.equal(h.rows.store_service_profiles[0].status, 'delivered')
  h.confirmed = true
  assert.equal((await h.service({ action: 'invite' })).status, 200)
  assert.equal(h.recovery, 1)
  assert.equal(JSON.stringify((await h.service({}, 'GET')).body).includes('PRIVATE'), false)
})

test('falha de SMTP não marca entrega; serviço não altera valores de assinatura; senha exige sessão', async () => {
  const h = harness()
  h.mailError = { message: 'test unavailable' }
  assert.equal((await h.service({ action: 'deliver' })).status, 502)
  assert.equal(h.rows.store_service_profiles.length, 0)
  assert.equal((await h.service({ action: 'save', ...customer() })).status, 200)
  assert.equal(h.rows.store_service_profiles[0].setup_fee, 300)
  assert.equal(h.rows.subscription_events.length, 0)
  h.authenticated = false
  assert.equal((await h.password('uma-senha-forte')).status, 401)
  h.authenticated = true
  assert.equal((await h.password('curta')).status, 400)
  assert.equal((await h.password('uma-senha-forte')).status, 200)
  assert.equal(h.sessionUpdates[0].password, 'uma-senha-forte')
  assert.equal(Object.hasOwn(h.sessionUpdates[0], 'user_id'), false)
})

test('configurações por seção preservam nome, contato, token e demais módulos omitidos', async () => {
  const h = harness(), store = h.rows.stores[0]
  store.whatsapp = '5545999999999'; store.notify_email = 'loja@example.test'
  assert.equal((await h.manage('store', 'POST', { logo_url: 'https://example.test/logo.png', accent_color: '#00e096' })).status, 200)
  assert.equal(store.name, 'target')
  assert.equal(store.whatsapp, '5545999999999')
  assert.equal(store.notify_email, 'loja@example.test')
  assert.equal(store.mp_access_token_enc, 'PRIVATE')
  assert.equal((await h.manage('store', 'POST', { selfservice_enabled: false })).status, 200)
  assert.equal(store.logo_url, 'https://example.test/logo.png')
  assert.equal((await h.manage('store', 'POST', { mp_access_token: 'fornecido-pelo-lojista' })).status, 200)
  assert.equal(store.mp_access_token_enc, 'ENCRYPTED_TEST')
  assert.equal(store.notify_email, 'loja@example.test')
  assert.equal((await h.manage('store', 'POST', { name: '' })).status, 400)
})

test('gestão de acesso recusa ações/dias inválidos e falha de auditoria sem alterar a loja', async () => {
  const h = harness(), store = h.rows.stores[0]
  for (const body of [{ action: 'desconhecida', days: 30 }, { action: 'grant', days: -1 }, { action: 'grant', days: 1.5 }, { action: 'grant', days: 3651 }, { action: 'set_until', until: '2026-02-30' }]) assert.equal((await h.access({ storeId: A, ...body })).status, 400)
  assert.equal(store.plan, 'pro')
  assert.equal(store.pro_until, '2099-01-01')
  h.auditError = true
  assert.equal((await h.access({ storeId: A, action: 'revoke' })).status, 503)
  assert.equal(store.plan, 'pro')
  h.auditError = false
  assert.equal((await h.access({ storeId: A, action: 'set_until', until: '2026-12-31' })).status, 200)
  assert.equal(store.pro_until, '2027-01-01T02:59:59.999Z')
  h.admin.role = 'suporte'
  assert.equal((await h.access({ storeId: A, action: 'grant', days: 30 })).status, 403)
})

test('módulos administrativos limitam serviços por papel e não expõem notas ou metadados na auditoria', async () => {
  const h = harness()
  h.rows.store_service_profiles.push({ store_id: A, package: 'setup', setup_fee: 300, notes: 'PRIVATE-NOTE', status: 'preparing' })
  const services = await h.services()
  assert.equal(services.status, 200)
  assert.equal(services.body.services[0].name, 'target')
  assert.equal(JSON.stringify(services.body).includes('PRIVATE-NOTE'), false)
  h.rows.admin_audit_log.push({ id: P, action: 'grant', target_store: A, meta: { private: 'PRIVATE-META' } })
  assert.equal(JSON.stringify((await h.audit()).body).includes('PRIVATE-META'), false)
  h.admin.role = 'suporte'
  assert.equal((await h.services()).status, 403)
  assert.equal((await h.audit()).status, 200)
  h.admin = null
  assert.equal((await h.audit()).status, 403)
})

test('falha de banco no diretório e indicadores retorna indisponibilidade, sem fingir lojas vazias ou receita zero', async () => {
  const h = harness()
  h.tableError = 'stores'
  assert.equal((await h.stores()).status, 503)
  assert.equal((await h.metrics()).status, 503)
  h.tableError = 'orders'
  assert.equal((await h.stores()).status, 503)
  assert.equal((await h.metrics()).status, 503)
})

test('tabelas administrativas ausentes identificam a migração necessária, sem retornar indicadores fictícios', async () => {
  const h = harness()
  for (const [table, request, migration] of [['subscription_events', h.metrics, '009'], ['store_service_profiles', h.services, '016']]) {
    for (const code of ['42P01', 'PGRST205']) {
      h.tableError = table
      h.databaseError = { code, message: `relation public.${table} does not exist` }
      const result = await request()
      assert.equal(result.status, 503)
      assert.equal(result.body.code, 'ADMIN_SCHEMA_PENDING')
      assert.equal(result.body.migration, migration)
      assert.ok(result.body.error.includes(migration))
      assert.equal(result.body.negocio, undefined)
      assert.equal(result.body.services, undefined)
    }
  }
  assert.equal(h.writes, 0)
})

test('permissão, conexão, coluna ou outra relação ausente não são confundidas com migração pendente', async () => {
  const h = harness()
  for (const [table, request] of [['subscription_events', h.metrics], ['store_service_profiles', h.services]]) {
    h.tableError = table
    for (const error of [
      { code: '42501', message: `permission denied for ${table}: PRIVATE` },
      { code: 'TEST', message: `connection failed ${table}: PRIVATE` },
      { code: '42703', message: `column ${table}.created_at does not exist: PRIVATE` },
      { code: '42P01', message: 'relation another_table does not exist: PRIVATE' },
    ]) {
      h.databaseError = error
      const result = await request()
      assert.equal(result.status, 503)
      assert.equal(result.body.code, 'ADMIN_DATA_UNAVAILABLE')
      assert.equal(result.body.migration, undefined)
      assert.equal(JSON.stringify(result.body).includes('PRIVATE'), false)
    }
  }
  assert.ok(h.logs.some(args => args[1].table === 'subscription_events' && args[1].code === '42501'))
  assert.equal(JSON.stringify(h.logs).includes('PRIVATE'), false)
})

test('indicadores e serviços voltam a carregar com as dependências instaladas', async () => {
  const h = harness()
  h.rows.stores[0].mp_subscription_id = 'subscription-test'
  h.rows.orders.push({ store_id: A, status: 'paid', total: 125.5, created_at: new Date().toISOString(), source: 'catalog' })
  h.rows.subscription_events.push({ type: 'subscribed', amount: 29.90, created_at: new Date().toISOString() })
  const metrics = await h.metrics()
  assert.equal(metrics.status, 200)
  assert.equal(metrics.body.negocio.mrr, 29.90)
  assert.equal(metrics.body.produto.gmv, 125.5)
  assert.equal(metrics.body.assinatura.novosAssin30, 1)
  const services = await h.services()
  assert.equal(services.status, 200)
  assert.deepEqual(services.body.services, [])
  assert.equal(JSON.stringify(metrics.body).includes('PRIVATE'), false)
})

test('checklist usa somente a loja da sessão, não expõe credenciais e separa aparência opcional', async () => {
  const h = harness()
  h.rows.products.forEach(p => { p.active = true })
  const result = await h.readiness()
  assert.equal(result.status, 200)
  assert.equal(result.body.steps.filter(s => s.required).length, 4)
  assert.equal(result.body.steps.find(s => s.id === 'appearance').required, false)
  assert.equal(result.body.steps.find(s => s.id === 'appearance').done, false)
  assert.equal(result.body.steps.find(s => s.id === 'catalog').done, true)
  assert.equal(JSON.stringify(result.body).includes('PRIVATE'), false)
  h.rows.products[1].active = false
  const noCatalog = await h.readiness()
  assert.equal(noCatalog.body.steps.find(s => s.id === 'catalog').done, false)
  h.ownStore.suspended = true
  assert.equal((await h.readiness()).status, 403)
  h.ownStore = null
  assert.equal((await h.readiness()).status, 401)
})

test('checklist trata falha de consulta como indisponibilidade e aceita somente ausência explícita de tema opcional', async () => {
  const h = harness()
  h.tableError = 'products'
  assert.equal((await h.readiness()).status, 503)
  h.tableError = 'storefront_settings'
  h.databaseError = { code: '42501', message: 'permission denied' }
  assert.equal((await h.readiness()).status, 503)
  h.databaseError = { code: '42P01', message: 'relation public.storefront_settings does not exist' }
  const result = await h.readiness()
  assert.equal(result.status, 200)
  assert.ok(result.body.steps.find(s => s.id === 'appearance').description.includes('aguarda ativação'))
  assert.equal(h.writes, 0)
})

test('pedidos do lojista distinguem lista vazia real de consulta indisponível', async () => {
  const h = harness()
  assert.deepEqual((await h.orders()).body, [])
  h.tableError = 'orders'
  const result = await h.orders()
  assert.equal(result.status, 503)
  assert.equal(result.body.length, undefined)
  assert.ok(result.body.error.includes('carregar seus pedidos'))
})
