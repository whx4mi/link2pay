import { NextRequest, NextResponse } from 'next/server'
import { getStoreApiContext } from '@/lib/storeApiContext'
export const dynamic = 'force-dynamic'
export async function GET(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { data, error } = await context.db.from('inventory_stocks').select('id, name, on_hand, reserved, revision').eq('store_id', context.store.id).order('name')
  if (error && ['42P01', 'PGRST205'].includes(error.code)) return NextResponse.json({ available: false, stocks: [] }, { headers: { 'Cache-Control': 'no-store' } })
  if (error) return NextResponse.json({ error: 'Não foi possível carregar os saldos de estoque.' }, { status: 503 })
  return NextResponse.json({ available: true, stocks: data || [] }, { headers: { 'Cache-Control': 'no-store' } })
}
