import type { Order } from '@/types'

export default function OrderDeliverySummary({ order }: { order: Order }) {
  if (order.fulfillment !== 'delivery') return null
  return <div style={{ paddingTop: 8, fontSize: 13 }}>
    <div className="flex justify-between"><span>Taxa de entrega</span><span>{Number(order.delivery_fee || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
    {order.delivery_zone && <div className="text-muted">Área: {order.delivery_zone}</div>}
    {order.delivery_estimate_min != null && order.delivery_estimate_max != null && <div className="text-muted">Estimativa: {order.delivery_estimate_min}–{order.delivery_estimate_max} min após a confirmação da loja.</div>}
  </div>
}
