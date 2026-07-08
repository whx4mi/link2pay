'use client'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { Order } from '@/types'
import QrCode from '@/app/components/QrCode'

function statusLabel(s: string) {
  const m: Record<string, string> = { paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado' }
  return m[s] || s
}

const DELIVERY_LABEL: Record<string, string> = {
  recebido: 'Recebido', confirmado: 'Confirmado', em_separacao: 'Em separação',
  saiu_entrega: 'Saiu para entrega', entregue: 'Entregue',
  pronto_retirada: 'Pronto para retirada', retirado: 'Retirado', cancelado: 'Cancelado',
}

type OrderView = Order & { events?: { status: string; by: string | null; created_at: string }[] }

export default function PublicOrder() {
  const { id } = useParams()
  const searchParams = useSearchParams()
  const returnStatus = searchParams.get('status')
  const [order, setOrder] = useState<OrderView | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirming, setConfirming] = useState(false)

  async function load() {
    try {
      const r = await fetch(`/api/public/order/${id}`)
      const data = await r.json()
      setOrder(data?.error ? null : data)
    } catch { /* noop */ }
    setLoading(false)
  }
  useEffect(() => { load() }, [id])

  async function confirmReceipt() {
    setConfirming(true)
    await fetch(`/api/public/order/${id}/confirm`, { method: 'POST' })
    await load()
    setConfirming(false)
  }

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!order) return <div className="text-danger" style={{ padding: '40px', textAlign: 'center' }}>Pedido não encontrado.</div>

  const ds = order.delivery_status || 'recebido'
  const isPickup = order.fulfillment === 'pickup'
  const chain = isPickup ? ['recebido', 'pronto_retirada', 'retirado'] : ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue']
  const curIdx = chain.indexOf(ds)
  const done = ds === 'entregue' || ds === 'retirado'
  const canConfirm = ds === 'saiu_entrega' || ds === 'pronto_retirada'
  const hasDelivery = !!order.fulfillment

  return (
    <div className="page" style={{ maxWidth: '480px', marginTop: '32px' }}>
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <div className="login-title" style={{ fontSize: '24px' }}>Link<span style={{ color: 'var(--accent)' }}>2</span>Pay</div>
      </div>

      {order.status === 'paid' ? (
        <div className="success-banner mb-16">
          <h2>✅ Pagamento confirmado!</h2>
          {order.paid_at && <p className="text-muted">em {new Date(order.paid_at).toLocaleString('pt-BR')}</p>}
        </div>
      ) : returnStatus === 'success' ? (
        <div style={{ background: 'rgba(250,173,20,0.1)', border: '1px solid var(--warning)', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: '16px', color: 'var(--warning)', textAlign: 'center' }}>
          ⏳ Pagamento em processamento. Esta página atualiza quando confirmar.
        </div>
      ) : null}

      <div className="card mb-16">
        <div className="flex justify-between items-center mb-16">
          <span style={{ fontWeight: 700, fontSize: '16px' }}>{order.customer_name}</span>
          <span className={`badge ${order.status}`}>{statusLabel(order.status)}</span>
        </div>
        {order.items.map((item, i) => (
          <div key={i} className="flex justify-between" style={{ padding: '8px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--border)' : 'none' }}>
            <span>{item.quantity}x {item.name}</span>
            <span style={{ color: 'var(--text-muted)' }}>R$ {(item.quantity * item.unit_price).toFixed(2)}</span>
          </div>
        ))}
        {order.discount ? (
          <div className="flex justify-between" style={{ padding: '8px 0', color: 'var(--accent)' }}>
            <span>Desconto</span>
            <span>-R$ {order.discount.toFixed(2)}</span>
          </div>
        ) : null}
        <div className="flex justify-between" style={{ padding: '12px 0 0', fontWeight: 700, fontSize: '18px' }}>
          <span>Total</span>
          <span style={{ color: 'var(--accent)' }}>R$ {order.total.toFixed(2)}</span>
        </div>
        {(order.fulfillment || order.address || order.notes) && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 13 }} className="text-muted">
            {order.fulfillment && <div>{order.fulfillment === 'delivery' ? '🛵 Entrega' : '🏪 Retirada'}</div>}
            {order.address && <div>📍 {order.address}</div>}
            {order.notes && <div>📝 {order.notes}</div>}
            {order.pay_on_delivery && order.pay_method && (
              <div>💵 Pagar na {isPickup ? 'retirada' : 'entrega'}: {order.pay_method === 'dinheiro' ? `dinheiro${order.change_for ? ` (troco p/ R$ ${Number(order.change_for).toFixed(2)})` : ''}` : order.pay_method === 'pix' ? 'Pix' : 'cartão'}</div>
            )}
          </div>
        )}
      </div>

      {/* Acompanhamento da entrega */}
      {hasDelivery && ds !== 'cancelado' && (
        <div className="card mb-16">
          <div style={{ fontWeight: 700, marginBottom: 12 }}>{isPickup ? '🏪 Retirada' : '🛵 Entrega'}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {chain.map((st, i) => {
              const reached = i <= curIdx
              return (
                <div key={st} className="flex items-center" style={{ gap: 10, padding: '6px 0' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0, background: reached ? 'var(--accent)' : 'var(--border, #ddd)', color: '#fff', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {reached ? '✓' : ''}
                  </div>
                  <span style={{ fontWeight: i === curIdx ? 700 : 400, color: reached ? 'inherit' : 'var(--text-muted)' }}>{DELIVERY_LABEL[st]}</span>
                </div>
              )
            })}
          </div>

          {canConfirm && (
            <button className="primary" onClick={confirmReceipt} disabled={confirming} style={{ width: '100%', padding: 14, fontSize: 16, marginTop: 14 }}>
              {confirming ? 'Confirmando...' : `✅ ${isPickup ? 'Retirei' : 'Recebi'} meu pedido`}
            </button>
          )}
          {done && (
            <div style={{ textAlign: 'center', marginTop: 12, color: 'var(--accent)', fontWeight: 600 }}>
              {isPickup ? '🎉 Pedido retirado!' : '🎉 Pedido entregue!'}
            </div>
          )}
        </div>
      )}

      {order.status === 'pending' && order.pay_on_delivery && !hasDelivery && (
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>✅ Pedido recebido!</div>
          <div className="text-muted" style={{ fontSize: 14 }}>Pagamento na entrega. A loja já foi avisada.</div>
        </div>
      )}

      {order.status === 'pending' && !order.pay_on_delivery && order.payment_link && (
        <div className="card" style={{ textAlign: 'center' }}>
          <a href={order.payment_link} target="_blank" rel="noreferrer">
            <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px' }}>
              💳 Pagar agora
            </button>
          </a>
          <div className="text-muted" style={{ fontSize: '13px', margin: '16px 0 8px' }}>ou aponte a câmera:</div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <QrCode value={order.payment_link} />
          </div>
        </div>
      )}
    </div>
  )
}
