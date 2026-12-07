import { supabaseAdmin } from '@/lib/supabase/admin'
import { couponDiscount, CouponValidationError, isMissingCouponsTable, normalizeCouponCode } from '@/lib/coupons'

export class CouponUnavailableError extends Error {}

export async function resolveCoupon(storeId: string, value: unknown, subtotal: number) {
  const code = normalizeCouponCode(value)
  const { data, error } = await supabaseAdmin().from('coupons')
    .select('code, discount_type, value, active').eq('store_id', storeId).eq('code', code).eq('active', true).maybeSingle()
  if (error) throw new CouponUnavailableError(isMissingCouponsTable(error) ? 'Os cupons desta loja aguardam ativação.' : 'Não foi possível validar o cupom. Tente novamente.')
  if (!data) throw new CouponValidationError('Cupom inválido ou desativado para esta loja.')
  return { code, discount: couponDiscount({ ...data, value: Number(data.value) }, subtotal), subtotal }
}
