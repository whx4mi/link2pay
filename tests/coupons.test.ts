import test from 'node:test'
import assert from 'node:assert/strict'
import { couponDiscount, normalizeCouponCode, parseCoupon, isMissingCouponsTable } from '../lib/coupons.ts'

test('cupom normaliza código e limita desconto aos produtos, com arredondamento em centavos', () => {
  const coupon = parseCoupon({ code: ' bemvindo ', discount_type: 'percentage', value: 12.5, active: true })
  assert.equal(coupon.code, 'BEMVINDO')
  assert.equal(couponDiscount(coupon, 19.99), 2.5)
  assert.equal(couponDiscount({ ...coupon, discount_type: 'fixed', value: 50 }, 20), 20)
  assert.equal(couponDiscount({ ...coupon, value: 100 }, 20), 20)
})

test('cupom recusa valores inválidos e não interpreta falha de permissão como tabela ausente', () => {
  for (const value of [0, -1, NaN, Infinity, '10', 100.01, 0.001]) assert.throws(() => parseCoupon({ code: 'TESTE', discount_type: 'percentage', value, active: true }))
  for (const code of ['a', '<script>', 'DESCONTO 10', 'A'.repeat(33), 10, null]) assert.throws(() => normalizeCouponCode(code))
  assert.throws(() => couponDiscount({ code: 'TESTE', discount_type: 'fixed', value: 5, active: false }, 20))
  assert.equal(isMissingCouponsTable({ code: '42501', message: 'permission denied for coupons' }), false)
  assert.equal(isMissingCouponsTable({ code: '42P01', message: 'relation public.coupons does not exist' }), true)
})
