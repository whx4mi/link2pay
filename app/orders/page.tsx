'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Order } from '@/types'

function statusLabel(s: string) {
  const m: Record<string, string> = { paid: 'Pago', pending: 'Aguardando', expired: 'Expirado', cancelled: 'Cancelado' }
  return m[s] || s
}

export default function Orders() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetch('/api/orders')
      .then(r => r.json())
      .then(data => { setOrders(Array.isArray(data) ? data : []); setLoading(false) })
  }, [])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/dashboard">Dashboard</a>
          <a href="/orders">Pedidos</a>
          <a href="/products">Produtos</a>
          <a href="/settings">Config</a>
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>

      <div className="page">
        <div className="flex justify-between items-center mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Pedidos</h1>
          <button className="primary" onClick={() => router.push('/new-order')}>+ Novo Pedido</button>
        </div>

        <div className="flex gap-8 mb-16">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'pending', label: 'Aguardando' },
            { id: 'paid', label: 'Pagos' },
            { id: 'expired', label: 'Expirados' }
          ].map(f => (
            <button
              key={f.id}
              className={filter === f.id ? 'primary' : 'secondary'}
              style={{ padding: '6px 14px', fontSize: '13px' }}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="card">
          {loading ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Nenhum pedido encontrado.</div>
          ) : (
            filtered.map(order => (
              <div
                key={order.id}
                className="order-row"
                onClick={() => router.push(`/orders/${order.id}`)}
                style={{ cursor: 'pointer' }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{order.customer_name}</div>
                  <div className="text-muted" style={{ fontSize: '12px' }}>
                    {order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-12">
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700 }}>R$ {order.total.toFixed(2)}</div>
                    <div className="text-muted" style={{ fontSize: '12px' }}>
                      {new Date(order.created_at).toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                  <span className={`badge ${order.status}`}>{statusLabel(order.status)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
