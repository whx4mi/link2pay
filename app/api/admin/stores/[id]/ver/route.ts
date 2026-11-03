import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/admin'
import { logAdmin } from '@/lib/adminAudit'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

// "Ver como lojista" — espelho SOMENTE LEITURA do que o lojista enxerga.
// Usa service_role (não a sessão do lojista); jamais retorna o token MP.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const { id } = await params

  const { data: store } = await db
    .from('stores')
    .select('id, name, slug, whatsapp, notify_email, plan, pro_until, suspended, segment, logo_url, cover_url, accent_color, selfservice_enabled, pay_on_delivery_enabled, open_amount_enabled, open_amount_label, mp_access_token_enc, created_at')
    .eq('id', id)
    .maybeSingle()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 404 })

  const [{ data: categories }, { data: products }, { data: orders }] = await Promise.all([
    db.from('categories').select('id, name, sort_order').eq('store_id', id).order('sort_order', { ascending: true }),
    db.from('products').select('id, name, price, active, description, image_url, category_id, sort_order, sold_out').eq('store_id', id).order('sort_order', { ascending: true }),
    db.from('orders').select('id, customer_name, total, status, source, created_at, paid_at').eq('store_id', id).order('created_at', { ascending: false }).limit(20),
  ])

  await logAdmin(admin, 'impersonate_view', id)

  const { mp_access_token_enc, ...safeStore } = store
  return NextResponse.json({
    store: { ...safeStore, has_mp_token: !!mp_access_token_enc },
    categories: categories ?? [],
    products: products ?? [],
    orders: orders ?? [],
  })
}
