import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { logAdmin } from '@/lib/adminAudit'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

// Ficha do lojista: dados + pedidos + eventos de auditoria + notas internas.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const { id } = await params

  const { data: store } = await db
    .from('stores')
    .select('id, name, slug, whatsapp, notify_email, plan, pro_until, suspended, segment, created_at, mp_subscription_id, mp_access_token_enc, owner_id')
    .eq('id', id)
    .maybeSingle()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 404 })

  // E-mail do dono.
  let email = '—'
  try {
    const { data: u } = await db.auth.admin.getUserById(store.owner_id)
    if (u?.user?.email) email = u.user.email
  } catch {}

  const { data: orders } = await db
    .from('orders')
    .select('id, customer_name, total, status, source, created_at, paid_at')
    .eq('store_id', id)
    .order('created_at', { ascending: false })
    .limit(50)

  const paid = (orders ?? []).filter(o => o.status === 'paid')
  const revenue = paid.reduce((a, o) => a + (Number(o.total) || 0), 0)

  const { data: events } = await db
    .from('admin_audit_log')
    .select('action, admin_email, meta, created_at')
    .eq('target_store', id)
    .order('created_at', { ascending: false })
    .limit(30)

  const { data: notes } = await db
    .from('store_notes')
    .select('id, note, admin_id, created_at')
    .eq('store_id', id)
    .order('created_at', { ascending: false })

  const { data: subEvents } = await db
    .from('subscription_events')
    .select('type, amount, meta, created_at')
    .eq('store_id', id)
    .order('created_at', { ascending: false })
    .limit(40)

  const { mp_access_token_enc, ...safe } = store
  return NextResponse.json({
    can_manage: hasRole(admin, 'ops'),
    store: { ...safe, email, has_mp_token: !!mp_access_token_enc },
    orders: orders ?? [],
    summary: { count: (orders ?? []).length, paid: paid.length, revenue },
    events: events ?? [],
    notes: notes ?? [],
    subEvents: subEvents ?? [],
  })
}

// Adiciona uma nota interna ao lojista.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const { note } = await req.json()
  if (!note || !String(note).trim()) {
    return NextResponse.json({ error: 'Nota vazia' }, { status: 400 })
  }
  const db = supabaseAdmin()
  const { id } = await params
  const { error } = await db.from('store_notes').insert({
    store_id: id,
    admin_id: admin.id,
    note: String(note).trim().slice(0, 2000),
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  await logAdmin(admin, 'note_add', id)
  return NextResponse.json({ ok: true })
}
