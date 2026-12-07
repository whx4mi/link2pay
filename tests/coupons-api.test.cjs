const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function harness() {
  const state = { store: { id: 'store-a', plan: 'pro', suspended: false }, rows: [], writes: 0 }
  const cache = new Map(), root = path.resolve(__dirname, '..')
  const db = { from(table) {
    assert.equal(table, 'coupons')
    let action = 'read', patch, filters = {}, single = false
    const query = {
      select: () => query, eq: (k, v) => { filters[k] = v; return query }, order: () => query,
      insert: v => { action = 'insert'; patch = v; return query },
      update: v => { action = 'update'; patch = v; return query },
      delete: () => { action = 'delete'; return query },
      maybeSingle: () => { single = true; return execute() }, then: resolve => execute().then(resolve),
    }
    async function execute() {
      if (state.error) return { data: null, error: state.error }
      const matches = row => Object.entries(filters).every(([k, v]) => row[k] === v)
      let rows = state.rows.filter(matches)
      if (action !== 'read') {
        assert.equal(action === 'insert' ? patch.store_id : filters.store_id, state.store.id)
        const duplicate = state.rows.some(r => r.store_id === state.store.id && r.code === patch?.code && (action === 'insert' || r.id !== filters.id))
        if (duplicate && (action === 'insert' || (action === 'update' && rows.length))) return { data: null, error: { code: '23505' } }
        if (action === 'insert') { const row = { ...patch, id: '11111111-1111-4111-8111-111111111111', created_at: '2026-12-07' }; state.rows.push(row); rows = [row]; state.writes++ }
        if (action === 'update' && rows.length) { rows.forEach(r => Object.assign(r, patch)); state.writes++ }
        if (action === 'delete' && rows.length) { state.rows = state.rows.filter(r => !matches(r)); state.writes++ }
      }
      return { data: single ? rows[0] ?? null : rows, error: null }
    }
    return query
  } }
  const stubs = {
    'next/server': { NextResponse: { json: (v, o) => Response.json(v, o) } },
    '@/lib/store': { getCurrentStore: async () => state.store, hasAccess: s => !s.suspended && s.plan === 'pro' },
    '@/lib/supabase/server': { supabaseServer: async () => db },
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file)
    const mod = { exports: {} }; cache.set(file, mod.exports)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const localRequire = id => id in stubs ? stubs[id] : id.startsWith('@/') ? load(path.join(root, id.slice(2) + '.ts')) : require(id)
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: localRequire, Response, console })
    return mod.exports
  }
  const api = load(path.join(root, 'app/api/coupons/route.ts'))
  state.call = async (method, body) => {
    const res = await api[method]({ json: async () => body })
    return { status: res.status, body: await res.json() }
  }
  return state
}

const coupon = () => ({ code: ' boasvindas ', discount_type: 'fixed', value: 5, active: true })
test('gestão de cupons isola lojas e permite criar, editar, desativar e excluir', async () => {
  const h = harness()
  h.rows.push({ ...coupon(), code: 'OUTRA', store_id: 'store-b', id: '22222222-2222-4222-8222-222222222222' })
  const created = await h.call('POST', { ...coupon(), store_id: 'store-b' })
  assert.equal(created.status, 200)
  assert.equal(h.rows[1].store_id, 'store-a')
  assert.equal(created.body.coupon.code, 'BOASVINDAS')
  assert.equal((await h.call('GET')).body.coupons.length, 1)
  assert.equal((await h.call('POST', coupon())).status, 409)
  assert.equal((await h.call('PUT', { ...coupon(), id: h.rows[0].id })).status, 404)
  assert.equal((await h.call('DELETE', { id: h.rows[0].id })).status, 404)
  assert.equal((await h.call('PUT', { ...coupon(), id: created.body.coupon.id, active: false, discount_type: 'percentage', value: 10 })).status, 200)
  assert.equal(h.rows[1].active, false)
  assert.equal((await h.call('DELETE', { id: created.body.coupon.id })).status, 200)
  assert.equal(h.rows.length, 1)
})

test('sem sessão, acesso inativo, configuração inválida ou migração ausente não escreve', async () => {
  const h = harness(), store = h.store
  h.store = null
  assert.equal((await h.call('GET')).status, 401)
  assert.equal((await h.call('POST', coupon())).status, 401)
  h.store = store; h.store.suspended = true
  assert.equal((await h.call('PUT', coupon())).status, 403)
  h.store.suspended = false
  assert.equal((await h.call('POST', { ...coupon(), value: -1 })).status, 400)
  h.error = { code: '42P01', message: 'relation public.coupons does not exist' }
  assert.equal((await h.call('POST', coupon())).body.ready, false)
  h.error = { code: '42501', message: 'permission denied for coupons' }
  assert.equal((await h.call('GET')).status, 503)
  assert.equal(h.writes, 0)
})
