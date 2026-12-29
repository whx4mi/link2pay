import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isMissingColumnError } from '@/lib/schemaCompatibility'

// Sempre dinâmico: o status do pedido muda (pago/expirado/entrega) e não pode vir de cache.
export const dynamic = 'force-dynamic'

// Endpoint público: status do pedido por id (uuid não adivinhável).
// Retorna apenas campos seguros para o cliente, + a timeline de entrega.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let db
  try { db = supabaseAdmin() }
  catch { return NextResponse.json({ error: 'Acompanhamento temporariamente indisponível.' }, { status: 503 }) }
  const baseFields = 'id, customer_name, items, discount, total, status, created_at, paid_at, payment_link, fulfillment, address, notes, pay_on_delivery, delivery_status, delivered_at, pay_method, change_for'
  let result = await db
    .from('orders')
    .select(`${baseFields}, delivery_fee, delivery_zone, delivery_estimate_min, delivery_estimate_max`)
    .eq('id', id)
    .maybeSingle()
  if (isMissingColumnError(result.error, ['delivery_fee', 'delivery_zone', 'delivery_estimate_min', 'delivery_estimate_max'])) {
    result = await db.from('orders').select(baseFields).eq('id', id).maybeSingle()
  }
  const { data, error } = result
  if (error) return NextResponse.json({ error: 'Acompanhamento temporariamente indisponível.' }, { status: 503 })
  if (!data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const { data: events, error: eventsError } = await db
    .from('order_events')
    .select('status, by, created_at')
    .eq('order_id', id)
    .order('created_at', { ascending: true })
  if (eventsError) return NextResponse.json({ error: 'Histórico temporariamente indisponível.' }, { status: 503 })

  let acceptance = await db.from('orders').select('acceptance_status, accepted_at, rejection_reason, refund_required').eq('id', id).maybeSingle()
  if (isMissingColumnError(acceptance.error, ['acceptance_status', 'accepted_at', 'rejection_reason', 'refund_required'])) acceptance = { data: null, error: null } as typeof acceptance
  if (acceptance.error) return NextResponse.json({ error: 'Aceite temporariamente indisponível.' }, { status: 503 })
  return NextResponse.json({ ...data, ...acceptance.data, events: events ?? [] }, { headers: { 'Cache-Control': 'no-store' } })
}
