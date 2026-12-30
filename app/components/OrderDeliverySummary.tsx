import type { Order } from '@/types'

export default function OrderDeliverySummary({ order }: { order: Order }) {
  if (order.fulfillment !== 'delivery') return null
  const distance = order.delivery_zone?.startsWith('Por distância:')
  return <div style={{ paddingTop: 8, fontSize: 13 }}>
    <div className="flex justify-between"><span>Taxa de entrega</span><span>{Number(order.delivery_fee || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
    {order.delivery_zone && <div className="text-muted">{distance ? 'Cálculo' : 'Área'}: {order.delivery_zone}</div>}
    {distance && <div className="text-muted" style={{ fontSize: 11 }}>Percurso estimado · <a href="https://openrouteservice.org/" target="_blank" rel="noreferrer">© openrouteservice / HeiGIT</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></div>}
    {order.delivery_estimate_min != null && order.delivery_estimate_max != null && <div className="text-muted">Estimativa: {order.delivery_estimate_min}–{order.delivery_estimate_max} min após a confirmação da loja.</div>}
  </div>
}
