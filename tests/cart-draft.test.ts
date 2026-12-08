import test from 'node:test'
import assert from 'node:assert/strict'
import { CART_MAX_AGE, cartStorageKey, readCartDraft, serializeCartDraft } from '../lib/cartDraft.ts'
import { rebuildCart } from '../lib/reorder.ts'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const now = 1_000_000_000

test('carrinho persistido é isolado por loja, versionado, expira e descarta dados malformados', () => {
  const raw = serializeCartDraft('loja-a', [{ id: A, quantity: 2, unit_price: 10 }], now)
  assert.deepEqual(readCartDraft(raw, 'loja-a', now + 1), [{ id: A, quantity: 2, unit_price: 10 }])
  assert.notEqual(cartStorageKey('loja-a'), cartStorageKey('loja-b'))
  for (const [value, slug, date] of [[raw, 'loja-b', now], [raw, 'loja-a', now + CART_MAX_AGE], [raw, 'loja-a', now - 1], ['{', 'loja-a', now], [raw.replace('"version":1', '"version":9'), 'loja-a', now]]) {
    assert.deepEqual(readCartDraft(value as string, slug as string, date as number), [])
  }
})

test('armazenamento guarda só itens válidos e preço de referência, sem dados pessoais nem desconto', () => {
  const raw = serializeCartDraft('loja-a', [
    { id: A, quantity: 2, unit_price: 10, address: 'PRIVATE', coupon: 'FORGED', name: 'PRIVATE' } as never,
    { id: A, quantity: 3 }, { id: B, quantity: -1 }, { id: 'forged', quantity: 1 },
  ], now)
  assert.equal(raw.includes('PRIVATE'), false)
  assert.equal(raw.includes('FORGED'), false)
  assert.deepEqual(readCartDraft(raw, 'loja-a', now), [{ id: A, quantity: 2, unit_price: 10 }])
})

test('restauração usa preços atuais e remove produtos esgotados ou removidos', () => {
  const raw = serializeCartDraft('loja-a', [{ id: A, quantity: 2, unit_price: 1 }, { id: B, quantity: 1, unit_price: 5 }], now)
  const restored = rebuildCart(readCartDraft(raw, 'loja-a', now), [{ id: A, name: 'Produto A', price: 12 }, { id: B, name: 'Produto B', price: 5, sold_out: true }])
  assert.deepEqual(restored.cart, { [A]: 2 })
  assert.deepEqual(restored.priceChanged, ['Produto A'])
  assert.deepEqual(restored.unavailable, ['Produto B'])
})
