import { NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
export const dynamic = 'force-dynamic'
export async function GET() {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 })
  const db = supabaseAdmin()
  const [events, stores] = await Promise.all([
    db.from('admin_audit_log').select('id, action, admin_email, target_store, created_at').order('created_at', { ascending: false }).limit(100),
    db.from('stores').select('id, name'),
  ])
  if (events.error || stores.error) return NextResponse.json({ error: 'Não foi possível consultar a auditoria.' }, { status: 503 })
  const names = new Map((stores.data || []).map(s => [s.id, s.name]))
  return NextResponse.json({ events: (events.data || []).map(e => ({ ...e, store_name: e.target_store ? names.get(e.target_store) || 'Loja removida' : null })) }, { headers: { 'Cache-Control': 'no-store' } })
}
