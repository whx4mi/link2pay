import { NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isMissingTableError } from '@/lib/schemaCompatibility'
export const dynamic = 'force-dynamic'
export async function GET() {
  const admin = await getAdminUser()
  if (!hasRole(admin, 'ops')) return NextResponse.json({ error: 'Seu papel não permite consultar os serviços.' }, { status: 403 })
  const db = supabaseAdmin()
  const [services, stores] = await Promise.all([
    db.from('store_service_profiles').select('store_id, package, setup_fee, support_monthly_fee, status, invited_at, delivered_at, updated_at').order('updated_at', { ascending: false }),
    db.from('stores').select('id, name, slug'),
  ])
  if (services.error || stores.error) {
    for (const [table, error] of [['store_service_profiles', services.error], ['stores', stores.error]] as const) {
      if (error) console.error('[admin.services] Consulta indisponível', { table, code: error.code })
    }
    if (!stores.error && isMissingTableError(services.error, 'store_service_profiles')) {
      return NextResponse.json({ error: 'O cadastro assistido ainda não foi ativado no banco de dados. Aplique a migração 016 no Supabase para carregar os serviços.', code: 'ADMIN_SCHEMA_PENDING', migration: '016' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Não foi possível carregar os serviços. Tente novamente.', code: 'ADMIN_DATA_UNAVAILABLE' }, { status: 503 })
  }
  const names = new Map((stores.data || []).map(s => [s.id, s]))
  return NextResponse.json({ services: (services.data || []).map(s => ({ ...s, name: names.get(s.store_id)?.name || 'Loja', slug: names.get(s.store_id)?.slug || null })) }, { headers: { 'Cache-Control': 'no-store' } })
}
