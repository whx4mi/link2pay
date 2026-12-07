import { NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
export const dynamic = 'force-dynamic'
export async function GET() {
  const admin = await getAdminUser()
  if (!hasRole(admin, 'ops')) return NextResponse.json({ error: 'Seu papel não permite consultar os serviços.' }, { status: 403 })
  const db = supabaseAdmin()
  const [services, stores] = await Promise.all([
    db.from('store_service_profiles').select('store_id, package, setup_fee, support_monthly_fee, status, invited_at, delivered_at, updated_at').order('updated_at', { ascending: false }),
    db.from('stores').select('id, name, slug'),
  ])
  if (services.error || stores.error) return NextResponse.json({ error: 'Não foi possível carregar os serviços. Confira a ativação do cadastro assistido (migração 016).' }, { status: 503 })
  const names = new Map((stores.data || []).map(s => [s.id, s]))
  return NextResponse.json({ services: (services.data || []).map(s => ({ ...s, name: names.get(s.store_id)?.name || 'Loja', slug: names.get(s.store_id)?.slug || null })) }, { headers: { 'Cache-Control': 'no-store' } })
}
