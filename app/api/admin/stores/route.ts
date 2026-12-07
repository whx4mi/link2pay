import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { logAdmin } from '@/lib/adminAudit'
import { logSubEvent } from '@/lib/subscription'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET() {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const { data: stores } = await db
    .from('stores')
    .select('id, name, slug, plan, pro_until, suspended, whatsapp, created_at, owner_id')
    .order('created_at', { ascending: false })

  const emails = new Map<string, string>()
  const { data: usersData } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
  for (const u of usersData?.users ?? []) {
    if (u.email) emails.set(u.id, u.email)
  }

  const { data: orders } = await db.from('orders').select('store_id, status, total')
  const agg = new Map<string, { count: number; paid: number; revenue: number }>()
  for (const o of orders ?? []) {
    if (!o.store_id) continue
    const a = agg.get(o.store_id) || { count: 0, paid: 0, revenue: 0 }
    a.count++
    if (o.status === 'paid') { a.paid++; a.revenue += Number(o.total) || 0 }
    agg.set(o.store_id, a)
  }

  const result = (stores ?? []).map(s => {
    const a = agg.get(s.id) || { count: 0, paid: 0, revenue: 0 }
    return {
      id: s.id, name: s.name, slug: s.slug, plan: s.plan, pro_until: s.pro_until,
      suspended: !!s.suspended, whatsapp: s.whatsapp, created_at: s.created_at,
      email: emails.get(s.owner_id) || '—',
      orders: a.count, paid: a.paid, revenue: a.revenue
    }
  })
  return NextResponse.json({ stores: result, can_manage: hasRole(admin, 'ops') })
}

export async function POST(req: NextRequest) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })
  // Ações de gestão exigem papel ops+ ('suporte' é somente leitura).
  if (!hasRole(admin, 'ops')) {
    return NextResponse.json({ error: 'Seu papel não permite esta ação.' }, { status: 403 })
  }

  const { storeId, action, days, until } = await req.json()
  if (!storeId) return NextResponse.json({ error: 'storeId obrigatório' }, { status: 400 })
  const db = supabaseAdmin()

  switch (action) {
    case 'revoke':
      await db.from('stores').update({ plan: 'free', pro_until: null }).eq('id', storeId)
      await logAdmin(admin, 'revoke', storeId)
      await logSubEvent(storeId, 'access_revoked', null, { by: admin.email })
      return NextResponse.json({ ok: true })

    case 'suspend':
      await db.from('stores').update({ suspended: true }).eq('id', storeId)
      await logAdmin(admin, 'suspend', storeId)
      await logSubEvent(storeId, 'suspended', null, { by: admin.email })
      return NextResponse.json({ ok: true })

    case 'unsuspend':
      await db.from('stores').update({ suspended: false }).eq('id', storeId)
      await logAdmin(admin, 'unsuspend', storeId)
      await logSubEvent(storeId, 'unsuspended', null, { by: admin.email })
      return NextResponse.json({ ok: true })

    case 'set_until': {
      const d = new Date(until)
      if (isNaN(d.getTime())) return NextResponse.json({ error: 'Data inválida' }, { status: 400 })
      d.setHours(23, 59, 59, 0)
      await db.from('stores').update({ plan: 'pro', pro_until: d.toISOString() }).eq('id', storeId)
      await logAdmin(admin, 'set_until', storeId, { until: d.toISOString() })
      return NextResponse.json({ ok: true, pro_until: d.toISOString() })
    }

    case 'grant':
    default: {
      const n = Number(days) || 30
      const { data: store } = await db.from('stores').select('pro_until').eq('id', storeId).maybeSingle()
      const base = store?.pro_until && new Date(store.pro_until) > new Date()
        ? new Date(store.pro_until)
        : new Date()
      base.setDate(base.getDate() + n)
      await db.from('stores').update({ plan: 'pro', pro_until: base.toISOString() }).eq('id', storeId)
      await logAdmin(admin, 'grant', storeId, { days: n, pro_until: base.toISOString() })
      await logSubEvent(storeId, 'access_granted', null, { by: admin.email, days: n })
      return NextResponse.json({ ok: true, pro_until: base.toISOString() })
    }
  }
}
