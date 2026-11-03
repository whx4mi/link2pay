import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { setDeliveryStatus } from '@/lib/orderEvents'
import type { Order } from '@/types'

export const dynamic = 'force-dynamic'

// Cliente confirma o recebimento ("Recebi meu pedido").
// Só válido quando o pedido saiu para entrega (ou está pronto para retirada).
// O id (uuid) é o segredo — quem tem o link do pedido é o cliente.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = supabaseAdmin()
  const { data } = await db.from('orders').select('*').eq('id', id).maybeSingle()
  if (!data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const order = data as Order
  const cur = order.delivery_status || 'recebido'
  const target = order.fulfillment === 'pickup' ? 'retirado' : 'entregue'
  const canConfirm = cur === 'saiu_entrega' || cur === 'pronto_retirada'
  if (!canConfirm) {
    return NextResponse.json({ error: 'O pedido ainda não está disponível para confirmação.' }, { status: 409 })
  }

  const updated = await setDeliveryStatus(order, target, 'cliente')
  if (!updated) return NextResponse.json({ error: 'Não foi possível confirmar.' }, { status: 500 })
  return NextResponse.json({ ok: true, delivery_status: updated.delivery_status })
}
