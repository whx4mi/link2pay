export interface CouponInput {
  code: string
  discount_type: 'fixed' | 'percentage'
  value: number
  active: boolean
}

export interface Coupon extends CouponInput {
  id: string
  created_at: string
}

export class CouponValidationError extends Error {}

export function normalizeCouponCode(value: unknown): string {
  if (typeof value !== 'string') throw new CouponValidationError('Informe o código do cupom.')
  const code = value.trim().toUpperCase()
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) throw new CouponValidationError('Use de 3 a 32 letras, números, hífen ou sublinhado no cupom.')
  return code
}

export function parseCoupon(value: unknown): CouponInput {
  if (!value || typeof value !== 'object') throw new CouponValidationError('Cupom inválido.')
  const input = value as Record<string, unknown>
  const code = normalizeCouponCode(input.code)
  if (input.discount_type !== 'fixed' && input.discount_type !== 'percentage') throw new CouponValidationError('Escolha desconto em reais ou porcentagem.')
  if (typeof input.value !== 'number' || !Number.isFinite(input.value) || input.value < 0.01 || input.value > (input.discount_type === 'percentage' ? 100 : 100000) || Math.abs(input.value * 100 - Math.round(input.value * 100)) > 0.000001) {
    throw new CouponValidationError(input.discount_type === 'percentage' ? 'Informe uma porcentagem entre 0,01 e 100, com até duas casas decimais.' : 'Informe um valor entre R$ 0,01 e R$ 100.000,00, com até duas casas decimais.')
  }
  if (typeof input.active !== 'boolean') throw new CouponValidationError('Informe se o cupom está ativo.')
  return { code, discount_type: input.discount_type, value: input.value, active: input.active }
}

// Calculado sobre produtos, em centavos; nunca desconta a taxa de entrega.
export function couponDiscount(coupon: CouponInput, subtotal: number): number {
  const parsed = parseCoupon(coupon)
  if (!parsed.active) throw new CouponValidationError('Cupom inválido ou desativado.')
  if (!Number.isFinite(subtotal) || subtotal < 0) throw new CouponValidationError('Subtotal inválido.')
  const cents = Math.round(subtotal * 100)
  const discount = parsed.discount_type === 'percentage' ? Math.round(cents * parsed.value / 100) : Math.round(parsed.value * 100)
  return Math.min(cents, discount) / 100
}

export function isMissingCouponsTable(error: { code?: string; message?: string } | null | undefined) {
  return !!error && ['42P01', 'PGRST205'].includes(error.code || '') && /\bcoupons\b/i.test(error.message || '')
}
