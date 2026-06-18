import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Sempre dinâmico: o status do pedido muda (pago/expirado) e não pode vir de cache.
export const dynamic = 'force-dynamic'

// Endpoint público: status do pedido por id (uuid não adivinhável).
// Retorna apenas campos seguros para o cliente.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const { data } = await supabaseAdmin()
    .from('orders')
    .select('id, customer_name, items, discount, total, status, paid_at, payment_link, fulfillment, address, notes, pay_on_delivery')
    .eq('id', params.id)
    .maybeSingle()
  if (!data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
  return NextResponse.json(data)
}
