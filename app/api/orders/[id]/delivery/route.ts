import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore, hasAccess } from '@/lib/store'
import { setDeliveryStatus, settlePayOnDelivery, nextStatus, chainFor, isTerminal, type DeliveryStatus } from '@/lib/orderEvents'
import type { Order } from '@/types'

export const dynamic = 'force-dynamic'

const ALL: DeliveryStatus[] = ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue', 'pronto_retirada', 'retirado', 'cancelado']

// Avança/define o status de entrega de um pedido do lojista.
// A leitura via sessão (RLS) garante que o pedido é da loja do usuário.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const supabase = await supabaseServer()

  // RLS: só retorna se o pedido pertence à loja do usuário.
  const { data: owned } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
  if (!owned) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const order = owned as Order
  if (order.store_id !== store.id) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
  const body = await req.json().catch(() => ({}))
  const cur = (order.delivery_status || 'recebido') as DeliveryStatus

  if (order.acceptance_status !== undefined && body.action !== 'settle_payment') {
    const action = body.action === 'accept' || body.action === 'reject' || body.action === 'advance' ? body.action : body.status === 'cancelado' ? 'cancel' : null
    if (!action) return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
    const { data, error } = await supabase.rpc('act_on_store_order', { p_store_id: store.id, p_order_id: id, p_action: action === 'advance' ? `advance:${cur}` : action, p_reason: typeof body.reason === 'string' ? body.reason.slice(0, 300) : null })
    if (error) return NextResponse.json({ error: error.code === 'P0001' ? error.message : 'Não foi possível atualizar o pedido.' }, { status: error.code === 'P0001' ? 409 : 503 })
    return NextResponse.json({ ok: true, ...data, chain: chainFor(order.fulfillment) })
  }

  if (body.action === 'settle_payment') {
    if (!order.pay_on_delivery || order.status !== 'pending' || !isTerminal(cur)) {
      return NextResponse.json({ error: 'O pedido não está disponível para liquidação.' }, { status: 409 })
    }
    const settled = await settlePayOnDelivery(order)
    if (!settled) return NextResponse.json({ error: 'Não foi possível registrar o pagamento.' }, { status: 409 })
    return NextResponse.json({ ok: true, delivery_status: settled.delivery_status, status: settled.status, chain: chainFor(order.fulfillment) })
  }

  let target: DeliveryStatus
  if (body.action === 'advance' || body.action === 'accept') {
    const nx = nextStatus(cur, order.fulfillment)
    if (!nx) return NextResponse.json({ error: 'Pedido já no status final.' }, { status: 409 })
    target = nx
  } else if (body.status && ALL.includes(body.status)) {
    if (body.status !== 'cancelado' && body.status !== nextStatus(cur, order.fulfillment)) return NextResponse.json({ error: 'Avance uma etapa por vez.' }, { status: 409 })
    if (isTerminal(cur) || cur === 'cancelado') return NextResponse.json({ error: 'Pedido já encerrado.' }, { status: 409 })
    target = body.status
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }

  const updated = await setDeliveryStatus(order, target, 'lojista')
  if (!updated) return NextResponse.json({ error: 'Não foi possível atualizar.' }, { status: 500 })
  return NextResponse.json({ ok: true, delivery_status: updated.delivery_status, status: updated.status, chain: chainFor(order.fulfillment) })
}
