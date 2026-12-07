import { NextRequest, NextResponse } from 'next/server'
import { getCurrentStore, hasAccess } from '@/lib/store'
import { supabaseServer } from '@/lib/supabase/server'
import { CouponValidationError, isMissingCouponsTable, parseCoupon } from '@/lib/coupons'

export const dynamic = 'force-dynamic'
const FIELDS = 'id, code, discount_type, value, active, created_at'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function failure(error: { code?: string; message?: string }) {
  if (isMissingCouponsTable(error)) return NextResponse.json({ error: 'Os cupons aguardam ativação. Fale com o suporte.', ready: false }, { status: 503 })
  if (error.code === '23505') return NextResponse.json({ error: 'Já existe um cupom com esse código nesta loja.' }, { status: 409 })
  return NextResponse.json({ error: 'Não foi possível acessar os cupons. Tente novamente.' }, { status: 503 })
}

export async function GET() {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const db = await supabaseServer()
  const { data, error } = await db.from('coupons').select(FIELDS).eq('store_id', store.id).order('created_at', { ascending: false })
  if (error) return failure(error)
  return NextResponse.json({ coupons: data ?? [], ready: true }, { headers: { 'Cache-Control': 'no-store' } })
}

async function write(req: NextRequest, action: 'create' | 'update' | 'delete') {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body || (action !== 'create' && (typeof body.id !== 'string' || !UUID.test(body.id)))) return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 })
  let coupon
  if (action !== 'delete') {
    try { coupon = parseCoupon(body) }
    catch (e) { if (e instanceof CouponValidationError) return NextResponse.json({ error: e.message }, { status: 400 }); throw e }
  }
  const db = await supabaseServer()
  // A loja vem exclusivamente da sessão; filtros e RLS isolam todos os lojistas.
  const query = action === 'create'
    ? db.from('coupons').insert({ ...coupon, store_id: store.id })
    : action === 'update'
      ? db.from('coupons').update(coupon!).eq('store_id', store.id).eq('id', body.id)
      : db.from('coupons').delete().eq('store_id', store.id).eq('id', body.id)
  const { data, error } = await query.select(FIELDS).maybeSingle()
  if (error) return failure(error)
  if (!data) return NextResponse.json({ error: 'Cupom não encontrado.' }, { status: 404 })
  return NextResponse.json({ coupon: data })
}

export const POST = (req: NextRequest) => write(req, 'create')
export const PUT = (req: NextRequest) => write(req, 'update')
export const DELETE = (req: NextRequest) => write(req, 'delete')
