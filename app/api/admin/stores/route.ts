import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { logAdmin } from '@/lib/adminAudit'
import { auditManagement } from '@/lib/storeApiContext'
import { parseAccessCommand, accessPatch, AdminAccessError } from '@/lib/adminAccess'
import { logSubEvent } from '@/lib/subscription'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET() {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const [storeResult, userResult, orderResult] = await Promise.all([
    db.from('stores').select('id, name, slug, plan, pro_until, suspended, whatsapp, created_at, owner_id').order('created_at', { ascending: false }),
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    db.from('orders').select('store_id, status, total'),
  ])
  if (storeResult.error || userResult.error || orderResult.error) return NextResponse.json({ error: 'Não foi possível carregar os lojistas. Tente novamente.' }, { status: 503 })
  const stores = storeResult.data, orders = orderResult.data
  const emails = new Map<string, string>()
  for (const user of userResult.data?.users ?? []) if (user.email) emails.set(user.id, user.email)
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

  let command
  try { command = parseAccessCommand(await req.json().catch(() => null)) }
  catch (e) { return NextResponse.json({ error: e instanceof AdminAccessError ? e.message : 'Requisição inválida.' }, { status: 400 }) }
  const { storeId, action } = command
  const db = supabaseAdmin()
  const { data: store, error: readError } = await db.from('stores').select('id, pro_until').eq('id', storeId).maybeSingle()
  if (readError) return NextResponse.json({ error: 'Não foi possível consultar o acesso.' }, { status: 503 })
  if (!store) return NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 })
  const patch = accessPatch(command, store)
  try { await auditManagement(admin, storeId, 'access_change_requested', { action, days: command.days, until: command.until }) }
  catch { return NextResponse.json({ error: 'A auditoria está indisponível. Tente novamente.' }, { status: 503 }) }
  const { error } = await db.from('stores').update(patch).eq('id', storeId)
  if (error) return NextResponse.json({ error: 'Não foi possível atualizar o acesso da loja.' }, { status: 503 })
  await logAdmin(admin, action, storeId, { days: command.days, until: patch.pro_until })
  const event = action === 'revoke' ? 'access_revoked' : action === 'suspend' ? 'suspended' : action === 'unsuspend' ? 'unsuspended' : 'access_granted'
  await logSubEvent(storeId, event, null, { by: admin.email, days: command.days, until: patch.pro_until })
  return NextResponse.json({ ok: true, ...patch })
}
