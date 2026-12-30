const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function harness() {
  const root = path.resolve(__dirname, '..'), cache = new Map()
  const state = { store: { id: 'store-a', name: 'Loja A', slug: 'loja-a', segment: 'conveniencia', plan: 'pro', suspended: false, accent_color: '#00e096', mp_access_token_enc: 'PRIVATE' }, rows: {}, writes: 0, missing: false }
  const db = {
    from(table) {
      let patch, mode = 'read', fields = '', filters = {}
      const query = {
        select(value) { fields = value; return query }, eq(key, value) { filters[key] = value; return query }, order() { return query },
        insert(value) { mode = 'insert'; patch = value; return query }, update(value) { mode = 'update'; patch = value; return query },
        single: () => execute(), maybeSingle: () => execute(),
        then: resolve => execute().then(resolve),
      }
      async function execute() {
        if (table === 'stores') return { data: state.store, error: null }
        if (table === 'products' || table === 'categories') return { data: [], error: null }
        assert.equal(table, 'storefront_settings')
        if (state.missing) return { data: null, error: { code: '42P01', message: 'relation public.storefront_settings does not exist' } }
        if (state.dbError) return { data: null, error: state.dbError }
        const id = mode === 'insert' ? patch.store_id : filters.store_id
        if (mode === 'insert') {
          if (state.rows[id]) return { data: null, error: { code: '23505' } }
          state.rows[id] = { published: null, ...structuredClone(patch) }; state.writes++
        } else if (mode === 'update') {
          if (!state.rows[id] || state.rows[id].revision !== filters.revision) return { data: null, error: null }
          Object.assign(state.rows[id], structuredClone(patch)); state.writes++
        }
        const row = state.rows[id]
        return { data: row ? Object.fromEntries(fields.split(',').map(key => [key.trim(), structuredClone(row[key.trim()])])) : null, error: null }
      }
      return query
    },
  }
  const stubs = {
    'next/server': { NextResponse: { json: (value, options) => Response.json(value, options) } },
    '@/lib/store': { getCurrentStore: async () => state.store, hasAccess: s => !s.suspended && s.plan === 'pro', isStorePro: s => s.plan === 'pro' },
    '@/lib/supabase/server': { supabaseServer: async () => db },
    '@/lib/supabase/admin': { supabaseAdmin: () => db },
    '@/lib/hours': { isOpenNow: () => true, nextOpenLabel: () => null },
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file)
    const mod = { exports: {} }; cache.set(file, mod.exports)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const localRequire = id => id in stubs ? stubs[id] : id.startsWith('@/') ? load(path.join(root, id.slice(2) + '.ts')) : id.startsWith('.') ? load(path.resolve(path.dirname(file), id)) : require(id)
    vm.runInNewContext(code, { exports: mod.exports, module: mod, require: localRequire, Response, console })
    return mod.exports
  }
  const editor = load(path.join(root, 'app/api/storefront/route.ts'))
  const storefront = load(path.join(root, 'app/api/public/store/[slug]/route.ts'))
  const model = load(path.join(root, 'lib/storefrontTheme.ts'))
  state.theme = id => model.defaultStorefrontTheme(id)
  state.get = () => editor.GET()
  state.public = () => storefront.GET({}, { params: Promise.resolve({ slug: 'loja-a' }) })
  state.put = body => editor.PUT({ json: async () => body })
  return state
}

test('rascunho é privado e só publicar altera o visual entregue à vitrine', async () => {
  const h = harness(), theme = h.theme('express')
  theme.title = 'Oferta ainda privada'
  assert.equal((await h.put({ action: 'draft', revision: 0, theme })).status, 200)
  const before = await (await h.public()).json()
  assert.equal(before.store.storefront_theme.template, 'legacy')
  assert.equal(JSON.stringify(before).includes('Oferta ainda privada'), false)
  assert.equal(JSON.stringify(before).includes('PRIVATE'), false)
  assert.equal((await h.put({ action: 'publish', revision: 1, theme })).status, 200)
  const after = await (await h.public()).json()
  assert.equal(after.store.storefront_theme.template, 'express')
  assert.equal(after.store.storefront_theme.title, theme.title)
})

test('store_id forjado não permite alterar outra loja e leitura do editor não revela token', async () => {
  const h = harness()
  h.rows['store-b'] = { published: h.theme('menu'), draft: h.theme('menu'), revision: 5 }
  assert.equal((await h.put({ action: 'publish', revision: 0, store_id: 'store-b', theme: h.theme('atelier') })).status, 200)
  assert.equal(h.rows['store-b'].revision, 5)
  assert.equal(h.rows['store-a'].published.template, 'atelier')
  const editor = await (await h.get()).json()
  assert.equal(editor.store.slug, 'loja-a')
  assert.equal(JSON.stringify(editor).includes('PRIVATE'), false)
})

test('duas abas não sobrescrevem publicação: apenas uma revisão concorrente é aceita', async () => {
  const h = harness()
  await h.put({ action: 'draft', revision: 0, theme: h.theme('essential') })
  const results = await Promise.all([h.put({ action: 'publish', revision: 1, theme: h.theme('studio') }), h.put({ action: 'publish', revision: 1, theme: h.theme('menu') })])
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  assert.equal(h.rows['store-a'].revision, 2)
  assert.equal(h.writes, 2)
})

test('sem sessão, acesso suspenso ou tema inválido não há escrita', async () => {
  const h = harness(), store = h.store
  h.store = null
  assert.equal((await h.put({ action: 'publish', revision: 0, theme: h.theme('express') })).status, 401)
  h.store = store; h.store.suspended = true
  assert.equal((await h.get()).status, 403)
  h.store.suspended = false
  assert.equal((await h.put({ action: 'publish', revision: 0, theme: {} })).status, 400)
  assert.equal((await h.put({ action: 'publish', revision: 2147483647, theme: h.theme('express') })).status, 400)
  assert.equal(h.writes, 0)
})

test('migração ausente não derruba vitrine nem informa salvamento falso no editor', async () => {
  const h = harness(); h.missing = true
  assert.equal((await h.get()).status, 503)
  assert.equal((await h.put({ action: 'publish', revision: 0, theme: h.theme('express') })).status, 503)
  const response = await h.public()
  assert.equal(response.status, 200)
  assert.equal((await response.json()).store.storefront_theme.template, 'legacy')
  assert.equal(h.writes, 0)
})
