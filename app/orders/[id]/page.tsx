'use client'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { Order } from '@/types'
import QrCode from '@/app/components/QrCode'
import OrderDeliverySummary from '@/app/components/OrderDeliverySummary'

function statusLabel(s: string) {
  const m: Record<string, string> = { paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado' }
  return m[s] || s
}

// Avisos pré-prontos que o lojista dispara pro cliente após o pagamento.
function notifyPresets(name: string, store: string) {
  const quem = store ? ` da ${store}` : ''
  const oi = `Olá${name ? ' ' + name.split(' ')[0] : ''}!`
  return [
    { label: '✅ Confirmado', text: `${oi} Recebemos seu pedido${quem} e ele já entrou na fila. 😊` },
    { label: '👨‍🍳 Em preparo', text: `${oi} Seu pedido${quem} já está em preparo.` },
    { label: '🛵 Saiu p/ entrega', text: `${oi} Seu pedido${quem} saiu para entrega e chega já já. 🛵` },
    { label: '🛍️ Pronto p/ retirada', text: `${oi} Seu pedido${quem} está pronto para retirada. É só vir buscar! 🛍️` },
  ]
}

function waDigits(contact?: string): string | null {
  if (!contact) return null
  const d = contact.replace(/\D/g, '')
  if (d.length < 10) return null
  return d.startsWith('55') ? d : `55${d}`
}

export default function OrderDetail() {
  const { id } = useParams()
  const searchParams = useSearchParams()
  const returnStatus = searchParams.get('status')
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [storeName, setStoreName] = useState('')
  const [msgIdx, setMsgIdx] = useState(2) // default: saiu para entrega

  useEffect(() => {
    fetch(`/api/orders?id=${id}`)
      .then(r => r.json())
      .then(data => { setOrder(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [id])

  useEffect(() => {
    fetch('/api/store')
      .then(r => r.json())
      .then(d => setStoreName(d?.store?.name || ''))
      .catch(() => {})
  }, [])

  async function copyLink() {
    if (!order?.payment_link) return
    await navigator.clipboard.writeText(order.payment_link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!order) return <div className="text-danger" style={{ padding: '40px', textAlign: 'center' }}>Pedido não encontrado.</div>

  return (
    <>

      <div className="page" style={{ maxWidth: '680px' }}>
        {order.fulfillment && <div className="card mb-16"><strong>{order.acceptance_status === 'pending' ? 'Aguardando aceite' : order.acceptance_status === 'rejected' ? 'Pedido recusado ou cancelado' : order.acceptance_status === 'accepted' ? 'Pedido aceito' : 'Operação do pedido'}</strong>{order.rejection_reason && <p>{order.rejection_reason}</p>}<a href="/dashboard/entregas">Abrir pedidos e entregas →</a>{order.refund_required && <p role="alert" className="error-msg">Pagamento recebido em pedido encerrado. Providencie o estorno no Mercado Pago; não há estorno automático.</p>}</div>}
        {returnStatus === 'success' && order.status !== 'paid' && (
          <div style={{ background: 'rgba(250,173,20,0.1)', border: '1px solid var(--warning)', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: '16px', color: 'var(--warning)' }}>
            ⏳ Pagamento em processamento. Aguarde a confirmação do Mercado Pago.
          </div>
        )}

        {order.status === 'paid' && (
          <div className="success-banner mb-16">
            <h2>✅ Pago!</h2>
            {order.paid_at && (
              <p className="text-muted">em {new Date(order.paid_at).toLocaleString('pt-BR')}</p>
            )}
          </div>
        )}

        <div className="card mb-16">
          <div className="flex justify-between items-center mb-16">
            <span style={{ fontWeight: 700, fontSize: '16px' }}>{order.customer_name}</span>
            <span className={`badge ${order.status}`}>{statusLabel(order.status)}</span>
          </div>
          {order.customer_contact && (
            <div className="text-muted mb-8">📱 {order.customer_contact}</div>
          )}
          {order.fulfillment && (
            <div className="text-muted mb-8">{order.fulfillment === 'delivery' ? '🛵 Entrega' : '🏪 Retirada'}{order.pay_on_delivery ? ' • 💵 pagar na ' + (order.fulfillment === 'delivery' ? 'entrega' : 'retirada') : ''}</div>
          )}
          {order.address && (
            <div className="text-muted mb-8">📍 {order.address}</div>
          )}
          {order.notes && (
            <div className="text-muted mb-8">📝 {order.notes}</div>
          )}
          <div className="text-muted" style={{ fontSize: '12px' }}>
            Criado em {new Date(order.created_at).toLocaleString('pt-BR')}
          </div>
        </div>

        <div className="card mb-16">
          <div style={{ fontWeight: 600, marginBottom: '12px' }}>Itens</div>
          {order.items.map((item, i) => (
            <div key={i} className="flex justify-between" style={{ padding: '8px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--border)' : 'none' }}>
              <span>{item.quantity}x {item.name}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                R$ {(item.quantity * item.unit_price).toFixed(2)}
              </span>
            </div>
          ))}
          <OrderDeliverySummary order={order} />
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
        </div>

        {order.payment_link && order.status === 'pending' && (
          <div className="card mb-16">
            <label>Link de pagamento</label>
            <div className="link-box">
              <span className="url">{order.payment_link}</span>
              <button className="primary" style={{ whiteSpace: 'nowrap', padding: '6px 14px' }} onClick={copyLink}>
                {copied ? '✓ Copiado' : 'Copiar'}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '14px' }}>
              <QrCode value={order.payment_link} size={160} />
            </div>
            {order.whatsapp_message && (
              <a href={order.whatsapp_message} target="_blank" rel="noreferrer">
                <button className="secondary" style={{ marginTop: '10px', width: '100%', background: '#075E54', color: '#fff', borderColor: 'transparent' }}>
                  📱 Abrir no WhatsApp
                </button>
              </a>
            )}
          </div>
        )}

        {order.status === 'paid' && (() => {
          const presets = notifyPresets(order.customer_name, storeName)
          const msg = presets[msgIdx].text
          const phone = waDigits(order.customer_contact)
          const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : null
          const mailUrl = order.customer_email
            ? `mailto:${order.customer_email}?subject=${encodeURIComponent('Atualização do seu pedido' + (storeName ? ' — ' + storeName : ''))}&body=${encodeURIComponent(msg)}`
            : null
          return (
            <div className="card mb-16">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Avisar cliente</div>
              <div className="text-muted mb-16" style={{ fontSize: '13px' }}>
                Escolha o aviso e envie pelo seu próprio WhatsApp ou e-mail.
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                {presets.map((p, i) => (
                  <button key={i} onClick={() => setMsgIdx(i)}
                    className={i === msgIdx ? 'primary' : 'secondary'}
                    style={{ padding: '6px 12px', fontSize: '13px' }}>
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="text-muted" style={{ fontSize: '13px', fontStyle: 'italic', padding: '10px 12px', background: 'var(--bg)', borderRadius: 'var(--radius)', marginBottom: '12px' }}>
                {msg}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                {waUrl ? (
                  <a href={waUrl} target="_blank" rel="noreferrer" style={{ flex: 1 }}>
                    <button className="secondary" style={{ width: '100%', background: '#075E54', color: '#fff', borderColor: 'transparent' }}>
                      📱 WhatsApp
                    </button>
                  </a>
                ) : (
                  <button className="secondary" disabled style={{ flex: 1 }} title="Cliente sem telefone válido">📱 Sem telefone</button>
                )}
                {mailUrl ? (
                  <a href={mailUrl} style={{ flex: 1 }}>
                    <button className="secondary" style={{ width: '100%' }}>✉️ E-mail</button>
                  </a>
                ) : (
                  <button className="secondary" disabled style={{ flex: 1 }} title="Cliente sem e-mail">✉️ Sem e-mail</button>
                )}
              </div>
            </div>
          )
        })()}

        <div className="text-muted" style={{ fontSize: '12px' }}>
          <div>ID: {order.id}</div>
          {order.mp_preference_id && <div>MP Preference: {order.mp_preference_id}</div>}
        </div>
      </div>
    </>
  )
}
