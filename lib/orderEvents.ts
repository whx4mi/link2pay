import { supabaseAdmin } from '@/lib/supabase/admin'
import { shouldSettlePayOnDelivery } from '@/lib/orderPolicy'
import type { Order } from '@/types'

export type DeliveryStatus = NonNullable<Order['delivery_status']>

// Cadeias de status por tipo de entrega.
const CHAIN_DELIVERY: DeliveryStatus[] = ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue']
const CHAIN_PICKUP: DeliveryStatus[] = ['recebido', 'pronto_retirada', 'retirado']

export function chainFor(fulfillment?: string | null): DeliveryStatus[] {
  return fulfillment === 'pickup' ? CHAIN_PICKUP : CHAIN_DELIVERY
}

// Próximo status na cadeia (ou null se já no fim).
export function nextStatus(current: DeliveryStatus, fulfillment?: string | null): DeliveryStatus | null {
  const chain = chainFor(fulfillment)
  const i = chain.indexOf(current)
  if (i < 0 || i >= chain.length - 1) return null
  return chain[i + 1]
}

// Status que representam "entrega concluída".
export function isTerminal(status: DeliveryStatus): boolean {
  return status === 'entregue' || status === 'retirado'
}

// Rótulos amigáveis.
export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  recebido: 'Recebido',
  confirmado: 'Confirmado',
  em_separacao: 'Em separação',
  saiu_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  pronto_retirada: 'Pronto para retirada',
  retirado: 'Retirado',
  cancelado: 'Cancelado',
}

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

  const { data, error } = await db.from('orders').update(patch).eq('id', order.id).select('*').maybeSingle()
  if (error) { console.error('[setDeliveryStatus]', error); return null }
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
