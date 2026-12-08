'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Order } from '@/types'
import StoreReadiness from '@/app/features/store/StoreReadiness'
import { ModuleState } from '@/app/components/platform/ModuleHeader'

function statusLabel(s: string) {
  const m: Record<string, string> = {
    paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado'
  }
  return m[s] || s
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function Dashboard() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [accessDays, setAccessDays] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    async function load() {
      try {
        const response = await fetch('/api/orders', { cache: 'no-store', signal: controller.signal })
        const data = await response.json()
        if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Não foi possível carregar seus pedidos.')
        if (!controller.signal.aborted) setOrders(data)
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Confira sua conexão e tente novamente.')
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    load()
    return () => controller.abort()
  }, [retry])

  useEffect(() => {
    fetch('/api/store')
      .then(r => r.json())
      .then(d => {
        const u = d?.store?.pro_until
        if (u) setAccessDays(Math.max(0, Math.ceil((new Date(u).getTime() - Date.now()) / 86400000)))
      })
      .catch(() => {})
  }, [])

  const paid = orders.filter(o => o.status === 'paid')
  const revenue = paid.reduce((a, o) => a + o.total, 0)
  const stats = {
    total: orders.length,
    paid: paid.length,
    pending: orders.filter(o => o.status === 'pending').length,
    revenue
  }

  const ticketMedio = paid.length ? revenue / paid.length : 0
  const conversao = orders.length ? (paid.length / orders.length) * 100 : 0

  const now = new Date()
  const monthRevenue = paid.reduce((a, o) => {
    const d = new Date(o.paid_at || o.created_at)
    return (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) ? a + o.total : a
  }, 0)

  // Faturamento dos últimos 6 meses
  const buckets: { label: string; value: number }[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    buckets.push({ label: MONTHS[d.getMonth()], value: 0 })
  }
  paid.forEach(o => {
    const d = new Date(o.paid_at || o.created_at)
    const diff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth())
    if (diff >= 0 && diff <= 5) buckets[5 - diff].value += o.total
  })
  const maxBar = Math.max(1, ...buckets.map(b => b.value))

  return (
    <>

      <div className="page">
        {accessDays != null && accessDays <= 21 && (
          <a href="/assinatura" style={{ textDecoration: 'none' }}>
            <div className="card mb-16" style={{ borderLeft: '3px solid var(--warning)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <div style={{ fontWeight: 600 }}>
                  {accessDays === 0 ? 'Seu acesso expira hoje' : `Faltam ${accessDays} dia${accessDays === 1 ? '' : 's'} de acesso`}
                </div>
                <div className="text-muted" style={{ fontSize: '13px', marginTop: '2px' }}>
                  Continue com tudo liberado por R$ 29,90/mês.
                </div>
              </div>
              <span className="badge pending" style={{ whiteSpace: 'nowrap' }}>Assinar →</span>
            </div>
          </a>
        )}
        <div className="flex justify-between items-center mb-24">
          <div>
            <h1 style={{ fontSize: '26px', fontWeight: 700 }}>Visão geral</h1>
            <div className="text-muted" style={{ marginTop: '4px' }}>Visão geral dos seus pagamentos</div>
          </div>
          <button className="primary" onClick={() => router.push('/new-order')}>
            + Novo Pedido
          </button>
        </div>

        <StoreReadiness />
        <ModuleState loading={loading} error={error} retry={() => setRetry(v => v + 1)} />
        {!loading && !error && <>
        <div className="stat-grid">
          <div className="stat-card">
            <div className="value">{brl(stats.revenue)}</div>
            <div className="label">Recebido total</div>
          </div>
          <div className="stat-card">
            <div className="value">{stats.paid}</div>
            <div className="label">Pagos</div>
          </div>
          <div className="stat-card">
            <div className="value" style={{ color: 'var(--warning)' }}>{stats.pending}</div>
            <div className="label">Aguardando</div>
          </div>
          <div className="stat-card">
            <div className="value" style={{ color: 'var(--text-muted)' }}>{stats.total}</div>
            <div className="label">Total de pedidos</div>
          </div>
        </div>

        <div className="card mb-16">
          <div style={{ fontWeight: 600, marginBottom: '16px' }}>Vendas</div>
          <div className="stat-grid" style={{ marginBottom: '20px' }}>
            <div className="stat-card">
              <div className="value">{brl(monthRevenue)}</div>
              <div className="label">Este mês</div>
            </div>
            <div className="stat-card">
              <div className="value">{brl(ticketMedio)}</div>
              <div className="label">Ticket médio</div>
            </div>
            <div className="stat-card">
              <div className="value">{conversao.toFixed(0)}%</div>
              <div className="label">Conversão</div>
            </div>
          </div>

          <div className="text-muted" style={{ fontSize: '13px', marginBottom: '10px' }}>Faturamento (6 meses)</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', height: '140px' }}>
            {buckets.map((b, i) => (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', height: '100%', justifyContent: 'flex-end' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{b.value > 0 ? brl(b.value).replace('R$ ', 'R$') : ''}</div>
                <div style={{ width: '100%', height: `${(b.value / maxBar) * 100}%`, minHeight: b.value > 0 ? '4px' : '0', background: 'var(--accent)', borderRadius: '6px 6px 0 0', transition: 'height .3s' }} />
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{b.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="flex justify-between items-center mb-16">
            <span style={{ fontWeight: 600 }}>Pedidos recentes</span>
            <a href="/orders" style={{ fontSize: '13px' }}>Ver todos →</a>
          </div>

          {loading ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Carregando...</div>
          ) : orders.length === 0 ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>
              Nenhum pedido ainda.<br />
              <a href="/new-order" style={{ marginTop: '8px', display: 'inline-block' }}>Criar primeiro pedido →</a>
            </div>
          ) : (
            orders.slice(0, 8).map(order => (
              <div key={order.id} className="order-row" onClick={() => router.push(`/orders/${order.id}`)} style={{ cursor: 'pointer' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{order.customer_name}</div>
                  <div className="text-muted" style={{ fontSize: '12px' }}>
                    {new Date(order.created_at).toLocaleString('pt-BR')}
                  </div>
                </div>
                <div className="flex items-center gap-12">
                  <span style={{ fontWeight: 700 }}>
                    {brl(order.total)}
                  </span>
                  <span className={`badge ${order.status}`}>{statusLabel(order.status)}</span>
                </div>
              </div>
            ))
          )}
        </div>
        </>}
      </div>
    </>
  )
}
