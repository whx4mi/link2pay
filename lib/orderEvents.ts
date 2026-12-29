import { supabaseAdmin } from '@/lib/supabase/admin'
import { shouldSettlePayOnDelivery } from '@/lib/orderPolicy'
import type { Order } from '@/types'
import { isTerminal, type DeliveryStatus } from '@/lib/deliveryStatus'

export { chainFor, nextStatus, isTerminal, STATUS_LABEL, type DeliveryStatus } from '@/lib/deliveryStatus'

// Registra um evento no histórico do pedido (service_role).
export async function logOrderEvent(orderId: string, status: string, by: string, note?: string): Promise<void> {
  try {
    await supabaseAdmin().from('order_events').insert({ order_id: orderId, status, by, note: note ?? null })
  } catch (err) {
    console.error('[orderEvents] falha ao registrar', status, orderId, err)
  }
}

// Aplica um novo status de entrega, grava evento e — se concluiu uma entrega
// "pague na entrega" — fecha o pagamento (status='paid', paid_at). Retorna o pedido atualizado.
export async function setDeliveryStatus(
  order: Order,
  status: DeliveryStatus,
  by: 'cliente' | 'lojista'
): Promise<Order | null> {
  const db = supabaseAdmin()
  const patch: Record<string, unknown> = { delivery_status: status }

  if (isTerminal(status)) {
    patch.delivered_at = new Date().toISOString()
    patch.delivered_by = by
    // Fecha o ciclo financeiro do "pague na entrega".
    if (shouldSettlePayOnDelivery(by, true, order.pay_on_delivery, order.status)) {
      patch.status = 'paid'
      patch.paid_at = new Date().toISOString()
    }
  }

  let query = db.from('orders').update(patch).eq('id', order.id).eq('status', order.status)
  if (order.delivery_status) query = query.eq('delivery_status', order.delivery_status)
  const { data, error } = await query.select('*').maybeSingle()
  if (error) { console.error('[setDeliveryStatus]', error); return null }
  if (!data) return null
  await logOrderEvent(order.id, status, by)
  if (patch.status === 'paid') await logOrderEvent(order.id, 'pago_na_entrega', by)
  return (data ?? null) as Order | null
}

// Liquidação financeira separada para o caso em que o cliente confirmou o
// recebimento antes do lojista registrar a cobrança na entrega.
export async function settlePayOnDelivery(order: Order): Promise<Order | null> {
  if (!order.pay_on_delivery || order.status !== 'pending' || !order.delivery_status || !isTerminal(order.delivery_status)) {
    return null
  }
  const paidAt = new Date().toISOString()
  const { data, error } = await supabaseAdmin()
    .from('orders')
    .update({ status: 'paid', paid_at: paidAt })
    .eq('id', order.id)
    .eq('status', 'pending')
    .eq('pay_on_delivery', true)
    .select('*')
    .maybeSingle()
  if (error) { console.error('[settlePayOnDelivery]', error); return null }
  if (data) await logOrderEvent(order.id, 'pago_na_entrega', 'lojista')
  return (data ?? null) as Order | null
}
