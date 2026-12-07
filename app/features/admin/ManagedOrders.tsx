'use client'
import { useEffect, useState } from 'react'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import type { Order } from '@/types'

export default function ManagedOrders() {
  const { storeFetch } = useStoreWorkspace()
  const [orders, setOrders] = useState<Order[] | null>(null), [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    storeFetch('/api/orders', { signal: controller.signal, cache: 'no-store' }).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Não foi possível consultar os pedidos.')
      if (!controller.signal.aborted) setOrders(data)
    }).catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [storeFetch])
  return <main className="page"><h1 className="mb-16">Pedidos da loja</h1><p className="text-muted mb-16">Consulta para acompanhamento do atendimento.</p>{error && <p role="alert">{error}</p>}{!orders && !error && <p role="status">Carregando pedidos...</p>}{orders?.length === 0 && <p>Nenhum pedido nesta loja.</p>}{orders?.map(o => <article key={o.id} className="card mb-16"><strong>{o.customer_name}</strong><p>{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</p><p>{Number(o.total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · {({ pending: 'Aguardando', paid: 'Pago', expired: 'Expirado', cancelled: 'Cancelado' })[o.status]}</p><p>{new Date(o.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p></article>)}</main>
}
