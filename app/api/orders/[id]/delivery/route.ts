import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { setDeliveryStatus, nextStatus, chainFor, type DeliveryStatus } from '@/lib/orderEvents'
import type { Order } from '@/types'

export const dynamic = 'force-dynamic'

const ALL: DeliveryStatus[] = ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue', 'pronto_retirada', 'retirado', 'cancelado']

// Avança/define o status de entrega de um pedido do lojista.
// A leitura via sessão (RLS) garante que o pedido é da loja do usuário.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  // RLS: só retorna se o pedido pertence à loja do usuário.
  const { data: owned } = await supabase.from('orders').select('*').eq('id', params.id).maybeSingle()
  if (!owned) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const order = owned as Order
  const body = await req.json().catch(() => ({}))
  const cur = (order.delivery_status || 'recebido') as DeliveryStatus

  let target: DeliveryStatus
  if (body.action === 'advance') {
    const nx = nextStatus(cur, order.fulfillment)
    if (!nx) return NextResponse.json({ error: 'Pedido já no status final.' }, { status: 409 })
    target = nx
  } else if (body.status && ALL.includes(body.status)) {
    target = body.status
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }

  const updated = await setDeliveryStatus(order, target, 'lojista')
  if (!updated) return NextResponse.json({ error: 'Não foi possível atualizar.' }, { status: 500 })
  return NextResponse.json({ ok: true, delivery_status: updated.delivery_status, status: updated.status, chain: chainFor(order.fulfillment) })
}
