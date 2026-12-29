'use client'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { Order } from '@/types'
import QrCode from '@/app/components/QrCode'
import OrderDeliverySummary from '@/app/components/OrderDeliverySummary'
import { chainFor, isTerminal, STATUS_LABEL, trackingComplete } from '@/lib/deliveryStatus'

function statusLabel(s: string) {
  const m: Record<string, string> = { paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado' }
  return m[s] || s
}

const EVENT_LABEL: Record<string, string> = { ...STATUS_LABEL, pago_na_entrega: 'Pagamento registrado pela loja' }
function eventDate(value: string) { return new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) }

type OrderView = Order & { events?: { status: string; by: string | null; created_at: string }[] }

export default function PublicOrder() {
  const { id } = useParams()
  const searchParams = useSearchParams()
  const returnStatus = searchParams.get('status')
  const [order, setOrder] = useState<OrderView | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshError, setRefreshError] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)

  useEffect(() => {
    let disposed = false, complete = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let controller: AbortController | undefined
    async function load() {
      if (disposed || document.visibilityState === 'hidden') return
      clearTimeout(timer)
      controller?.abort()
      const request = new AbortController()
      controller = request
      try {
        const r = await fetch(`/api/public/order/${encodeURIComponent(String(id))}`, { cache: 'no-store', signal: request.signal })
        if (r.status === 404) {
          if (!disposed && !request.signal.aborted) { setOrder(null); setRefreshError('Pedido não encontrado.'); complete = true }
          return
        }
        if (!r.ok) throw new Error('Status indisponível')
        const data = await r.json() as OrderView
        if (!data.id || !Array.isArray(data.items)) throw new Error('Resposta inválida')
        if (!disposed && !request.signal.aborted) {
          setOrder(data); setRefreshError(''); setUpdatedAt(new Date().toISOString())
          complete = trackingComplete(data)
        }
      } catch {
        if (!disposed && !request.signal.aborted) setRefreshError('Não foi possível atualizar. Tentaremos novamente; você também pode atualizar agora.')
      } finally {
        if (!disposed && !request.signal.aborted) {
          setLoading(false)
          if (!complete && !document.hidden) timer = setTimeout(load, 15000)
        }
      }
    }
    function onVisibility() {
      clearTimeout(timer)
      controller?.abort()
      if (document.visibilityState !== 'hidden' && !complete) void load()
    }
    void load()
    document.addEventListener('visibilitychange', onVisibility)
    return () => { disposed = true; clearTimeout(timer); controller?.abort(); document.removeEventListener('visibilitychange', onVisibility) }
  }, [id, refreshKey])

  async function confirmReceipt() {
    setConfirming(true); setConfirmError('')
    try {
      const r = await fetch(`/api/public/order/${id}/confirm`, { method: 'POST' })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        throw new Error(d.error || 'Não foi possível confirmar o recebimento.')
      }
      setRefreshKey(k => k + 1)
    } catch (e) { setConfirmError(e instanceof Error ? e.message : 'Falha na confirmação. Tente novamente.') }
    finally { setConfirming(false) }
  }

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!order || order.id !== id) return <div className="text-danger" role="alert" style={{ padding: '40px', textAlign: 'center' }}>{refreshError || 'Carregando pedido...'}<button className="secondary" onClick={() => setRefreshKey(k => k + 1)}>Tentar novamente</button></div>

  const ds = order.delivery_status || 'recebido'
  const isPickup = order.fulfillment === 'pickup'
  const chain = chainFor(order.fulfillment)
  const curIdx = chain.indexOf(ds)
  const done = isTerminal(ds)
  const canConfirm = order.status !== 'cancelled' && (ds === 'saiu_entrega' || ds === 'pronto_retirada')
  const hasDelivery = !!order.fulfillment

  return (
    <div className="page" style={{ maxWidth: '480px', marginTop: '32px' }}>
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <div className="login-title" style={{ fontSize: '24px' }}>Link<span style={{ color: 'var(--accent)' }}>2</span>Pay</div>
      </div>

      <div className="text-muted mb-16" style={{ fontSize: 12 }}>
        <p role="status">{refreshError || (trackingComplete(order) ? 'Acompanhamento concluído.' : 'Atualização automática a cada 15 segundos enquanto esta página estiver visível.')}</p>
        {updatedAt && <p>Última atualização: {eventDate(updatedAt)}</p>}
        <button className="secondary" style={{ padding: '6px 12px', marginTop: 6 }} onClick={() => setRefreshKey(k => k + 1)}>Atualizar agora</button>
      </div>

      {order.acceptance_status === 'pending' && <div className="card mb-16" role="status"><h2 style={{ fontSize: 18, marginBottom: 8 }}>Pedido enviado. Aguardando aceite da loja.</h2><p className="text-muted">A loja ainda vai confirmar a disponibilidade e o preparo. {order.status === 'paid' ? 'Seu pagamento já foi confirmado.' : !order.pay_on_delivery ? 'O aceite será liberado após a confirmação do pagamento.' : 'O pagamento será feito na entrega ou retirada.'}</p></div>}
      {order.acceptance_status === 'accepted' && <div className="card mb-16" role="status"><strong>Pedido aceito pela loja</strong>{order.accepted_at && <p className="text-muted">{eventDate(order.accepted_at)}</p>}</div>}
      {order.acceptance_status === 'rejected' && <div className="card mb-16" role="status"><h2 style={{ fontSize: 18 }}>Pedido não será atendido</h2><p>{order.rejection_reason || 'Entre em contato com a loja.'}</p>{order.refund_required && <p className="text-muted">O pagamento foi recebido. A loja precisa providenciar o estorno pelo meio de pagamento. Esta mensagem não confirma um estorno realizado.</p>}</div>}

      {order.status === 'paid' ? (
        <div className="success-banner mb-16">
          <h2>✅ Pagamento confirmado!</h2>
          {order.paid_at && <p className="text-muted">em {new Date(order.paid_at).toLocaleString('pt-BR')}</p>}
        </div>
      ) : returnStatus === 'success' && order.status === 'pending' ? (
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
        {(order.fulfillment || order.address || order.notes) && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 13 }} className="text-muted">
            {order.fulfillment && <div>{order.fulfillment === 'delivery' ? '🛵 Entrega' : '🏪 Retirada'}</div>}
            {order.address && <div>📍 {order.address}</div>}
            {order.notes && <div>📝 {order.notes}</div>}
            {order.pay_on_delivery && order.pay_method && (
              <div>💵 Pagamento na {isPickup ? 'retirada' : 'entrega'}: {order.pay_method === 'dinheiro' ? `dinheiro${order.change_for ? ` (troco p/ R$ ${Number(order.change_for).toFixed(2)})` : ''}` : order.pay_method === 'pix' ? 'Pix' : 'cartão'}</div>
            )}
          </div>
        )}
      </div>

      {/* Acompanhamento da entrega */}
      {hasDelivery && (
        <div className="card mb-16">
          <div style={{ fontWeight: 700, marginBottom: 12 }}>{isPickup ? '🏪 Retirada' : '🛵 Entrega'}</div>
          {ds === 'cancelado' ? <p role="status">Pedido cancelado.</p> : <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {chain.map((st, i) => {
              const reached = i <= curIdx
              return (
                <div key={st} className="flex items-center" style={{ gap: 10, padding: '6px 0' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0, background: reached ? 'var(--accent)' : 'var(--border, #ddd)', color: '#fff', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {reached ? '✓' : ''}
                  </div>
                  <div>
                    <span style={{ fontWeight: i === curIdx ? 700 : 400, color: reached ? 'inherit' : 'var(--text-muted)' }}>{STATUS_LABEL[st]}</span>
                    {(() => {
                      const time = order.events?.find(e => e.status === st)?.created_at || (st === 'recebido' ? order.created_at : isTerminal(st) && ds === st ? order.delivered_at : null)
                      return time ? <div className="text-muted" style={{ fontSize: 11 }}><time dateTime={time}>{eventDate(time)}</time></div> : null
                    })()}
                  </div>
                </div>
              )
            })}
          </div>}

          {!!order.events?.length && <details style={{ marginTop: 12 }}>
            <summary>Histórico do pedido ({order.events.length})</summary>
            <ol style={{ paddingLeft: 20, marginTop: 8 }}>
              {order.events.map((e, i) => <li key={`${e.created_at}-${i}`} style={{ padding: '4px 0' }}>{EVENT_LABEL[e.status] || 'Atualização do pedido'}<div className="text-muted" style={{ fontSize: 11 }}><time dateTime={e.created_at}>{eventDate(e.created_at)}</time>{e.by === 'cliente' ? ' · cliente' : e.by === 'lojista' ? ' · loja' : ''}</div></li>)}
            </ol>
          </details>}

          {confirmError && <p role="alert" className="error-msg">{confirmError}</p>}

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

      {order.status === 'pending' && order.acceptance_status !== 'rejected' && order.delivery_status !== 'cancelado' && !order.pay_on_delivery && order.payment_link && (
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
