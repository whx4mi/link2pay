import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultDeliverySettings, parseDeliverySettings, quoteDelivery } from '../lib/delivery.ts'
import { buildPaymentItems, calculateOrderAmounts } from '../lib/orderAmounts.ts'
import { parseSavedCart, rebuildCart } from '../lib/reorder.ts'
import { chainFor, nextStatus, trackingComplete } from '../lib/deliveryStatus.ts'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'
const settings = () => parseDeliverySettings({ enabled: true, minimum_order: 20, estimate_min: 20, estimate_max: 45, zones: [{ id: 'centro', name: 'Centro', fee: 4.5 }] })

test('entrega exige área válida e mínimo em produtos; retirada e configuração legada continuam sem taxa', () => {
  assert.deepEqual(quoteDelivery(settings(), 'delivery', 'centro', 20), { fee: 4.5, zone: 'Centro', estimate_min: 20, estimate_max: 45 })
  assert.throws(() => quoteDelivery(settings(), 'delivery', 'centro', 19.99), /mínimo/)
  assert.throws(() => quoteDelivery(settings(), 'delivery', 'outra', 50), /área/)
  assert.equal(quoteDelivery(settings(), 'pickup', null, 1).fee, 0)
  assert.equal(quoteDelivery(parseDeliverySettings(null), 'delivery', null, 1).fee, 0)
  assert.deepEqual(parseDeliverySettings(null), defaultDeliverySettings())
})

test('configuração recusa taxas inválidas, áreas duplicadas e prazos incoerentes', () => {
  for (const fee of [-1, Infinity, NaN, '4.50']) assert.throws(() => parseDeliverySettings({ ...settings(), zones: [{ id: 'a', name: 'Centro', fee }] }))
  assert.throws(() => parseDeliverySettings({ ...settings(), zones: [] }))
  assert.throws(() => parseDeliverySettings({ ...settings(), zones: [{ id: 'a', name: 'Centro', fee: 0 }, { id: 'b', name: 'céntro', fee: 1 }] }))
  assert.throws(() => parseDeliverySettings({ ...settings(), estimate_max: 10 }))
  assert.throws(() => parseDeliverySettings({ ...settings(), estimate_min: 1.5 }))
})

test('itens do provedor fecham em centavos com desconto e frete, inclusive quantidades fracionando o desconto', () => {
  for (const discount of [0, 0.01, 1, 9.99, 14.22, 99]) {
    const items = [{ name: 'Lata', unit_price: 3.33, quantity: 3 }, { name: 'Gelo', unit_price: 2.01, quantity: 2 }]
    const amounts = calculateOrderAmounts(items, discount, 4.5)
    const payment = buildPaymentItems(items, discount, 4.5)
    const sum = payment.reduce((s, i) => s + Math.round(i.unit_price * 100) * i.quantity, 0)
    assert.equal(sum, Math.round(amounts.total * 100))
    assert.equal(payment.find(i => i.id === 'delivery-fee')?.unit_price, 4.5)
    assert.ok(payment.every(i => i.unit_price > 0 && Number.isInteger(i.quantity)))
  }
  assert.equal(calculateOrderAmounts([{ name: 'Item', unit_price: 0.1, quantity: 3 }], 0, 0.2).total, 0.5)
  assert.throws(() => calculateOrderAmounts([{ name: 'Item', unit_price: 1, quantity: 1.5 }]))
  assert.throws(() => calculateOrderAmounts([{ name: 'Item', unit_price: 1, quantity: 1 }], 0, -1))
})

test('recompra aceita legado, recusa histórico inválido e remove esgotados/removidos com aviso de preço', () => {
  assert.deepEqual(parseSavedCart('{quebrado'), [])
  assert.deepEqual(parseSavedCart(JSON.stringify({ version: 99, items: [] })), [])
  assert.deepEqual(parseSavedCart(JSON.stringify([{ id: A, quantity: 2 }])), [{ id: A, quantity: 2 }])
  const saved = parseSavedCart(JSON.stringify({ version: 2, items: [
    { id: A, quantity: 2, unit_price: 10 }, { id: B, quantity: 1 }, { id: C, quantity: 1 },
    { id: A, quantity: 9 }, { id: 'invalid', quantity: 3 }, { id: B, quantity: -1 },
  ] }))
  const rebuilt = rebuildCart(saved, [{ id: A, name: 'Refri', price: 12 }, { id: B, name: 'Gelo', price: 5, sold_out: true }])
  assert.deepEqual(rebuilt.cart, { [A]: 2 })
  assert.deepEqual(rebuilt.priceChanged, ['Refri'])
  assert.equal(rebuilt.unavailable.length, 2)
})

test('rastreio mantém atualização enquanto o COD entregue ainda aguarda cobrança', () => {
  assert.equal(trackingComplete({ status: 'pending', fulfillment: 'delivery', delivery_status: 'entregue' }), false)
  assert.equal(trackingComplete({ status: 'paid', fulfillment: 'delivery', delivery_status: 'saiu_entrega' }), false)
  assert.equal(trackingComplete({ status: 'paid', fulfillment: 'delivery', delivery_status: 'entregue' }), true)
  assert.equal(trackingComplete({ status: 'paid', fulfillment: null }), true)
  assert.equal(trackingComplete({ status: 'pending', fulfillment: 'pickup', delivery_status: 'cancelado' }), true)
  assert.equal(nextStatus('recebido', 'pickup'), 'confirmado')
  assert.deepEqual(chainFor('pickup'), ['recebido', 'confirmado', 'pronto_retirada', 'retirado'])
})
