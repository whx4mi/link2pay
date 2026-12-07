import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasAccess } from '@/lib/store'
import { parseRequestedCatalogItems, resolveCatalogItems, PublicCheckoutValidationError } from '@/lib/publicCheckout'
import { calculateOrderAmounts } from '@/lib/orderAmounts'
import { CouponValidationError, normalizeCouponCode } from '@/lib/coupons'
import { CouponUnavailableError, resolveCoupon } from '@/lib/couponServer'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body.slug !== 'string') return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 })
  try {
    const code = normalizeCouponCode(body.code)
    const requested = parseRequestedCatalogItems(body.items)
    const db = supabaseAdmin()
    const { data: store, error } = await db.from('stores').select('id, plan, pro_until, suspended, selfservice_enabled').eq('slug', body.slug).maybeSingle()
    if (error) throw error
    if (!store) return NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 })
    if (!hasAccess(store) || !store.selfservice_enabled) return NextResponse.json({ error: 'Esta loja não está aceitando pedidos.' }, { status: 403 })
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip')?.trim() || 'unknown'
    const limit = await db.rpc('claim_public_checkout', { p_store_id: store.id, p_client_key: createHash('sha256').update(ip.slice(0, 128)).digest('hex'), p_store_limit: 120, p_client_limit: 30 })
    if (limit.error) throw limit.error
    if (!limit.data) return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429, headers: { 'Retry-After': '60' } })
    const products = await db.from('products').select('id, name, price, active, sold_out').eq('store_id', store.id).eq('active', true).in('id', requested.map(i => i.id))
    if (products.error) throw products.error
    const subtotal = calculateOrderAmounts(resolveCatalogItems(requested, products.data ?? [])).subtotal
    return NextResponse.json(await resolveCoupon(store.id, code, subtotal), { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    if (e instanceof CouponValidationError || e instanceof PublicCheckoutValidationError) return NextResponse.json({ error: e.message }, { status: 400 })
    return NextResponse.json({ error: e instanceof CouponUnavailableError ? e.message : 'Não foi possível validar o cupom. Tente novamente.' }, { status: 503 })
  }
}
