'use client'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { Order } from '@/types'
import QrCode from '@/app/components/QrCode'

function statusLabel(s: string) {
  const m: Record<string, string> = { paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado' }
  return m[s] || s
}

export default function PublicOrder() {
  const { id } = useParams()
  const searchParams = useSearchParams()
  const returnStatus = searchParams.get('status')
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/public/order/${id}`)
      .then(r => r.json())
      .then(data => { setOrder(data?.error ? null : data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [id])

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!order) return <div className="text-danger" style={{ padding: '40px', textAlign: 'center' }}>Pedido não encontrado.</div>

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
          </div>
        )}
      </div>

      {order.status === 'pending' && order.pay_on_delivery && (
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>✅ Pedido recebido!</div>
          <div className="text-muted" style={{ fontSize: 14 }}>
            Pagamento na {order.fulfillment === 'delivery' ? 'entrega' : 'retirada'}. A loja já foi avisada.
          </div>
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
