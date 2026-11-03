import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Sempre dinâmico: o status do pedido muda (pago/expirado/entrega) e não pode vir de cache.
export const dynamic = 'force-dynamic'

// Endpoint público: status do pedido por id (uuid não adivinhável).
// Retorna apenas campos seguros para o cliente, + a timeline de entrega.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = supabaseAdmin()
  const { data } = await db
    .from('orders')
    .select('id, customer_name, items, discount, total, status, paid_at, payment_link, fulfillment, address, notes, pay_on_delivery, delivery_status, delivered_at, pay_method, change_for')
    .eq('id', id)
    .maybeSingle()
  if (!data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const { data: events } = await db
    .from('order_events')
    .select('status, by, created_at')
    .eq('order_id', id)
    .order('created_at', { ascending: true })

  return NextResponse.json({ ...data, events: events ?? [] })
}
