import type { Order } from '@/types'

export type DeliveryStatus = NonNullable<Order['delivery_status']>
const CHAIN_DELIVERY: DeliveryStatus[] = ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue']
const CHAIN_PICKUP: DeliveryStatus[] = ['recebido', 'confirmado', 'pronto_retirada', 'retirado']
export function chainFor(fulfillment?: string | null): DeliveryStatus[] { return fulfillment === 'pickup' ? CHAIN_PICKUP : CHAIN_DELIVERY }
export function nextStatus(current: DeliveryStatus, fulfillment?: string | null): DeliveryStatus | null {
  const chain = chainFor(fulfillment), index = chain.indexOf(current)
  return index >= 0 && index < chain.length - 1 ? chain[index + 1] : null
}
export function isTerminal(status: DeliveryStatus): boolean { return status === 'entregue' || status === 'retirado' }
export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  recebido: 'Recebido', confirmado: 'Confirmado', em_separacao: 'Em separação', saiu_entrega: 'Saiu para entrega',
  entregue: 'Entregue', pronto_retirada: 'Pronto para retirada', retirado: 'Retirado', cancelado: 'Cancelado',
}
export function trackingComplete(order: Pick<Order, 'status' | 'fulfillment' | 'delivery_status'>): boolean {
  if (order.status === 'cancelled' || order.delivery_status === 'cancelado') return true
  if (order.fulfillment) return !!order.delivery_status && isTerminal(order.delivery_status) && order.status !== 'pending'
  return order.status !== 'pending'
}
