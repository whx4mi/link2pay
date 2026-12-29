'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Order } from '@/types'
import { STATUS_LABEL, nextStatus } from '@/lib/deliveryStatus'
import OrderDeliverySummary from '@/app/components/OrderDeliverySummary'
import ModuleHeader from '@/app/components/platform/ModuleHeader'

const money = (value: number) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = (value: string) => new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
const nextLabel: Record<string, string> = { confirmado: 'Iniciar separação', em_separacao: 'Saiu para entrega', saiu_entrega: 'Marcar entregue', pronto_retirada: 'Marcar retirado' }

export default function DeliveryDesk() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState<'pending' | 'active' | 'closed'>('pending')
  const [rejecting, setRejecting] = useState<{ id: string; cancel: boolean } | null>(null)
  const [reason, setReason] = useState('')
  const reasonField = useRef<HTMLTextAreaElement>(null)
  const alive = useRef(true), request = useRef<AbortController | null>(null)
  const load = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController(); request.current = controller
    try {
      const response = await fetch('/api/orders', { cache: 'no-store', signal: controller.signal })
      const data = await response.json()
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Não foi possível carregar os pedidos.')
      if (alive.current && !controller.signal.aborted) { setOrders(data); setError('') }
    } catch (e) { if (alive.current && !controller.signal.aborted) setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { if (alive.current && !controller.signal.aborted) setLoading(false) }
  }, [])
  useEffect(() => {
    alive.current = true; void load()
    const refresh = () => { if (!document.hidden) void load() }
    const timer = setInterval(refresh, 15000)
    document.addEventListener('visibilitychange', refresh)
    return () => { alive.current = false; request.current?.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [load])
  useEffect(() => { if (rejecting) reasonField.current?.focus() }, [rejecting])

  const deliveryOrders = orders.filter(o => o.fulfillment)
  const closed = (o: Order) => ['entregue', 'retirado', 'cancelado'].includes(o.delivery_status || '') || ['cancelled', 'expired'].includes(o.status)
  const pending = deliveryOrders.filter(o => !closed(o) && (o.acceptance_status === 'pending' || (!o.acceptance_status && (!o.delivery_status || o.delivery_status === 'recebido'))))
  const active = deliveryOrders.filter(o => !closed(o) && !pending.includes(o))
  const completed = deliveryOrders.filter(closed)
  const visible = tab === 'pending' ? pending : tab === 'active' ? active : completed
  useEffect(() => { const original = document.title; document.title = pending.length ? `(${pending.length}) Pedidos aguardando · Link2Pay` : 'Pedidos e entregas · Link2Pay'; return () => { document.title = original } }, [pending.length])

  async function act(id: string, action: Record<string, unknown>) {
    if (busy) return
    setBusy(id); setError('')
    try {
      const response = await fetch(`/api/orders/${id}/delivery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Não foi possível atualizar o pedido.')
      setRejecting(null); setReason(''); await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Confira o pedido antes de repetir.') }
    finally { setBusy('') }
  }
  function contact(order: Order) {
    const digits = (order.customer_contact || '').replace(/\D/g, '')
    const phone = digits.startsWith('55') ? digits : `55${digits}`
    const message = encodeURIComponent(`Olá, ${order.customer_name}! Acompanhe seu pedido: ${window.location.origin}/p/${order.id}`)
    return `https://wa.me/${phone}?text=${message}`
  }

  return <main className="page">
    <ModuleHeader title="Pedidos e entregas" description="Confira, aceite e acompanhe cada pedido da sua loja." actions={<button className="module-secondary" onClick={() => void load()}>Atualizar pedidos</button>} />
    {error && <div className="card mb-16" role="alert"><p className="error-msg">{error}</p><button className="secondary" onClick={() => void load()}>Tentar novamente</button></div>}
    {!loading && pending.length > 0 && <div className="card mb-16" role="status" style={{ borderColor: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><div><strong>{pending.length} pedido{pending.length > 1 ? 's aguardam' : ' aguarda'} seu aceite</strong><p className="text-muted" style={{ marginTop: 4 }}>O cliente só verá a confirmação quando você aceitar.</p></div><button className="primary" onClick={() => setTab('pending')}>Conferir pedidos</button></div>}
    <nav aria-label="Filtrar pedidos" className="flex gap-8 mb-24" style={{ flexWrap: 'wrap' }}>
      {([['pending', 'Aguardando aceite', pending.length], ['active', 'Em andamento', active.length], ['closed', 'Encerrados', completed.length]] as const).map(([value, label, count]) => <button key={value} className={tab === value ? 'primary' : 'secondary'} aria-pressed={tab === value} onClick={() => setTab(value)}>{label} ({count})</button>)}
    </nav>
    {loading ? <p role="status">Carregando pedidos…</p> : visible.length === 0 ? <div className="card module-empty"><strong>Nenhum pedido nesta etapa</strong><p>Os pedidos aparecem aqui. Atualização a cada 15 segundos enquanto esta página estiver visível.</p></div> : visible.map(order => {
      const waiting = pending.includes(order)
      const next = nextStatus(order.delivery_status || 'recebido', order.fulfillment)
      const canAccept = order.pay_on_delivery || order.status === 'paid'
      return <article key={order.id} className="card mb-16">
        <div className="flex justify-between items-center" style={{ gap: 12, flexWrap: 'wrap', marginBottom: 12 }}><div><h2 style={{ fontSize: 18 }}>{order.customer_name}</h2><p className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>{date(order.created_at)} · {order.fulfillment === 'pickup' ? 'Retirada' : 'Entrega'} · #{order.id.slice(0, 8)}</p></div><strong style={{ fontSize: 22 }}>{money(order.total)}</strong></div>
        <div className="flex gap-8 mb-16" style={{ flexWrap: 'wrap' }}><span className="badge pending">{waiting ? 'Aguardando aceite' : STATUS_LABEL[order.delivery_status || 'recebido']}</span><span className={`badge ${order.status}`}>{order.status === 'paid' ? 'Pago' : order.status === 'expired' ? 'Expirado' : order.status === 'cancelled' ? 'Cancelado' : order.pay_on_delivery ? 'Pagamento na entrega' : 'Aguardando pagamento'}</span></div>
        <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0' }}>{order.items.map((item, index) => <li key={index} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', overflowWrap: 'anywhere' }}>{item.quantity} × {item.name}</li>)}</ul>
        {order.address && <p style={{ marginBottom: 8 }}><strong>Endereço:</strong> {order.address}</p>}
        <OrderDeliverySummary order={order} />
        {order.notes && <p className="text-muted" style={{ marginBottom: 8 }}>Observações: {order.notes}</p>}
        {order.pay_method && <p className="text-muted" style={{ marginBottom: 12 }}>Receber por {order.pay_method === 'dinheiro' ? 'dinheiro' : order.pay_method === 'cartao' ? 'cartão' : 'Pix'}{order.change_for ? ` · troco para ${money(order.change_for)}` : ''}</p>}
        {order.rejection_reason && <p style={{ marginBottom: 12 }}>Motivo: {order.rejection_reason}</p>}
        {order.refund_required && <div role="status" className="error-msg">Estorno pendente de atendimento: confira o pagamento e providencie o estorno no Mercado Pago. O sistema não realizou um estorno automático.</div>}
        <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
          {waiting && <><button className="primary" disabled={!!busy || !canAccept} onClick={() => void act(order.id, { action: 'accept' })}>{busy === order.id ? 'Atualizando…' : 'Aceitar pedido'}</button><button className="secondary" disabled={!!busy} onClick={() => { setReason(''); setRejecting({ id: order.id, cancel: false }) }}>Recusar pedido</button></>}
          {!closed(order) && !waiting && next && <button className="primary" disabled={!!busy} onClick={() => void act(order.id, { action: 'advance' })}>{order.fulfillment === 'pickup' && order.delivery_status === 'confirmado' ? 'Pronto para retirada' : nextLabel[order.delivery_status || 'recebido'] || 'Avançar pedido'}</button>}
          {!waiting && !closed(order) && order.delivery_status !== 'saiu_entrega' && <button className="secondary" disabled={!!busy} onClick={() => { setReason(''); setRejecting({ id: order.id, cancel: true }) }}>Cancelar pedido</button>}
          {order.customer_contact && <a className="module-secondary" href={contact(order)} target="_blank" rel="noreferrer">Conversar com cliente</a>}
          <a className="module-secondary" href={`/orders/${order.id}`}>Ver pedido</a>
          {order.pay_on_delivery && order.status === 'pending' && ['entregue', 'retirado'].includes(order.delivery_status || '') && <button className="primary" disabled={!!busy} onClick={() => void act(order.id, { action: 'settle_payment' })}>Registrar pagamento</button>}
        </div>
        {waiting && !canAccept && <p className="text-muted" style={{ marginTop: 10 }}>Aguarde o pagamento on-line para aceitar. Você pode recusar se não puder atender.</p>}
        {rejecting?.id === order.id && <form onSubmit={event => { event.preventDefault(); void act(order.id, { ...(rejecting.cancel ? { status: 'cancelado' } : { action: 'reject' }), reason }) }} style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 16 }}><label htmlFor={`reason-${order.id}`}>Motivo informado ao cliente</label><textarea ref={reasonField} id={`reason-${order.id}`} required minLength={3} maxLength={300} value={reason} onChange={event => setReason(event.target.value)} placeholder="Ex.: produto indisponível para entrega hoje." />{order.status === 'paid' && <p className="text-muted">O pedido está pago. A recusa libera o estoque e exige providenciar o estorno separadamente.</p>}<div className="flex gap-8" style={{ marginTop: 12 }}><button type="submit" className="primary" disabled={!!busy || reason.trim().length < 3}>Confirmar {rejecting.cancel ? 'cancelamento' : 'recusa'}</button><button type="button" className="secondary" onClick={() => setRejecting(null)}>Voltar</button></div></form>}
      </article>
    })}
  </main>
}
