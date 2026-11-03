'use client'
import { useEffect, useState } from 'react'
import { Order } from '@/types'

const LABEL: Record<string, string> = {
  recebido: 'Recebido', confirmado: 'Confirmado', em_separacao: 'Em separação',
  saiu_entrega: 'Saiu para entrega', entregue: 'Entregue',
  pronto_retirada: 'Pronto p/ retirada', retirado: 'Retirado', cancelado: 'Cancelado',
}
const NEXT_LABEL: Record<string, string> = {
  recebido: 'Confirmar', confirmado: 'Iniciar separação', em_separacao: 'Saiu p/ entrega',
  saiu_entrega: 'Marcar entregue', pronto_retirada: 'Marcar retirado',
}
function brl(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }

export default function Entregas() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')

  async function load() {
    const r = await fetch('/api/orders')
    const d = await r.json()
    setOrders(Array.isArray(d) ? d : [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id)
    await fetch(`/api/orders/${id}/delivery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    await load()
    setBusy('')
  }

  const nextOf = (o: Order) => {
    const chain = o.fulfillment === 'pickup'
      ? ['recebido', 'pronto_retirada', 'retirado']
      : ['recebido', 'confirmado', 'em_separacao', 'saiu_entrega', 'entregue']
    const i = chain.indexOf(o.delivery_status || 'recebido')
    return i >= 0 && i < chain.length - 1 ? chain[i + 1] : null
  }

  function waNotify(o: Order) {
    const phone = (o.customer_contact || '').replace(/\D/g, '')
    const link = typeof window !== 'undefined' ? `${window.location.origin}/p/${o.id}` : `/p/${o.id}`
    const ds = o.delivery_status || 'recebido'
    const msgs: Record<string, string> = {
      recebido: 'Recebemos seu pedido! 🧾',
      confirmado: 'Seu pedido foi confirmado! ✅',
      em_separacao: 'Estamos separando seu pedido. 📦',
      saiu_entrega: 'Seu pedido saiu para entrega! 🛵',
      pronto_retirada: 'Seu pedido está pronto para retirada! 🏪',
    }
    const txt = encodeURIComponent(`${msgs[ds] || 'Atualização do seu pedido'}\n\nAcompanhe: ${link}`)
    return phone ? `https://wa.me/55${phone}?text=${txt}` : `https://wa.me/?text=${txt}`
  }

  // Entregas ativas = tem fulfillment e não está concluída/cancelada.
  const ativas = orders.filter(o =>
    o.fulfillment && !['entregue', 'retirado', 'cancelado'].includes(o.delivery_status || 'recebido'))
  const concluidas = orders.filter(o =>
    o.fulfillment && ['entregue', 'retirado'].includes(o.delivery_status || ''))

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/dashboard">Painel</a>
          <a href="/orders">Pedidos</a>
        </div>
      </nav>
      <div className="page">
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Despacho de entregas</h1>
          <div className="text-muted" style={{ marginTop: 4 }}>Acompanhe e atualize o status de cada pedido.</div>
        </div>

        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : (
          <>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Ativas ({ativas.length})</h2>
            {ativas.length === 0 && <div className="text-muted" style={{ padding: '16px 0' }}>Nenhuma entrega em andamento.</div>}
            {ativas.map(o => {
              const nx = nextOf(o)
              return (
                <div key={o.id} className="card mb-16">
                  <div className="flex justify-between items-center" style={{ marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{o.customer_name} · {brl(Number(o.total))}</div>
                      <div className="text-muted" style={{ fontSize: 12 }}>
                        {o.fulfillment === 'pickup' ? '🏪 Retirada' : '🛵 Entrega'}
                        {o.pay_on_delivery ? ` · 💵 paga na ${o.fulfillment === 'pickup' ? 'retirada' : 'entrega'}` : ` · ${o.status === 'paid' ? 'pago' : 'aguardando pgto'}`}
                        {o.pay_method === 'dinheiro' && o.change_for ? ` · troco p/ ${brl(Number(o.change_for))}` : ''}
                      </div>
                    </div>
                    <span className="badge pending">{LABEL[o.delivery_status || 'recebido']}</span>
                  </div>
                  {o.address && <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>📍 {o.address}</div>}
                  {o.notes && <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>📝 {o.notes}</div>}
                  <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
                    {nx && (
                      <button className="primary" style={{ padding: '6px 14px', fontSize: 13 }} disabled={busy === o.id} onClick={() => act(o.id, { action: 'advance' })}>
                        {NEXT_LABEL[o.delivery_status || 'recebido'] || `→ ${LABEL[nx]}`}
                      </button>
                    )}
                    {o.customer_contact && (
                      <a className="secondary" href={waNotify(o)} target="_blank" rel="noreferrer" style={{ padding: '6px 12px', fontSize: 13 }}>📱 Avisar cliente</a>
                    )}
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: 13 }} disabled={busy === o.id} onClick={() => { if (confirm('Cancelar esta entrega?')) act(o.id, { status: 'cancelado' }) }}>Cancelar</button>
                  </div>
                </div>
              )
            })}

            {concluidas.length > 0 && (
              <>
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: '24px 0 12px' }}>Concluídas ({concluidas.length})</h2>
                {concluidas.slice(0, 20).map(o => (
                  <div key={o.id} className="flex justify-between items-center" style={{ padding: '8px 0', borderBottom: '1px solid var(--border, #eee)', gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{o.customer_name} · {brl(Number(o.total))}</div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        {LABEL[o.delivery_status || '']}{o.delivered_at ? ` · ${new Date(o.delivered_at).toLocaleString('pt-BR')}` : ''}{o.delivered_by ? ` · por ${o.delivered_by}` : ''}
                      </div>
                    </div>
                    {o.pay_on_delivery && o.status === 'pending' ? (
                      <button className="primary" style={{ padding: '6px 12px', fontSize: 12 }} disabled={busy === o.id} onClick={() => act(o.id, { action: 'settle_payment' })}>
                        Registrar pagamento
                      </button>
                    ) : <span className="badge paid">✓</span>}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}
