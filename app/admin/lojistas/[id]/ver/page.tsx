'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { segmentLabel } from '@/lib/segments'

function brl(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function d(s: string | null) { return s ? new Date(s).toLocaleDateString('pt-BR') : '—' }

interface Data {
  store: {
    id: string; name: string; slug: string | null; whatsapp: string | null; notify_email: string | null
    plan: string; pro_until: string | null; suspended: boolean; segment: string | null
    logo_url: string | null; cover_url: string | null; accent_color: string | null
    selfservice_enabled: boolean; pay_on_delivery_enabled: boolean; open_amount_enabled: boolean
    open_amount_label: string | null; has_mp_token: boolean; created_at: string
  }
  categories: { id: string; name: string; sort_order: number }[]
  products: { id: string; name: string; price: number; active: boolean; description: string | null; image_url: string | null; category_id: string | null; sold_out: boolean }[]
  orders: { id: string; customer_name: string; total: number; status: string; source: string | null; created_at: string }[]
}

export default function VerComo() {
  const params = useParams()
  const id = params?.id as string
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)

  useEffect(() => {
    if (!id) return
    ;(async () => {
      const r = await fetch(`/api/admin/stores/${id}/ver`)
      if (r.status === 403) { setDenied(true); setLoading(false); return }
      if (r.ok) setData(await r.json())
      setLoading(false)
    })()
  }, [id])

  const catName = (cid: string | null) => data?.categories.find(c => c.id === cid)?.name || ''

  return (
    <>
      {/* Banner de impersonação — sempre visível */}
      <div style={{ background: '#8a5a00', color: '#fff', padding: '10px 16px', fontSize: 13, textAlign: 'center', position: 'sticky', top: 0, zIndex: 50 }}>
        👁️ Vendo como <strong>{data?.store.name || 'lojista'}</strong> — somente leitura.{' '}
        <a href={`/admin/lojistas/${id}`} style={{ color: '#fff', textDecoration: 'underline' }}>Sair</a>
      </div>

      <div className="page">
        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : denied ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Acesso restrito.</div>
        ) : !data ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Loja não encontrada.</div>
        ) : (
          <>
            <div className="mb-24">
              <h1 style={{ fontSize: '22px', fontWeight: 700 }}>{data.store.name}</h1>
              <div className="text-muted" style={{ marginTop: 4, fontSize: 13 }}>
                Painel do lojista (espelho) · {data.store.slug ? `/loja/${data.store.slug}` : 'sem vitrine'}
              </div>
            </div>

            {/* Config da vitrine */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Configuração da vitrine</div>
              <Row k="Segmento" v={segmentLabel(data.store.segment)} />
              <Row k="Token MP" v={data.store.has_mp_token ? '✅ configurado' : '⚠️ ausente'} />
              <Row k="Self-service" v={data.store.selfservice_enabled ? 'ligado' : 'desligado'} />
              <Row k="Pagar na entrega" v={data.store.pay_on_delivery_enabled ? 'ligado' : 'desligado'} />
              <Row k="Valor aberto" v={data.store.open_amount_enabled ? 'ligado' : 'desligado'} />
              <Row k="WhatsApp" v={data.store.whatsapp || '—'} />
              <Row k="Cor de destaque" v={data.store.accent_color || '—'} />
            </div>

            {/* Catálogo */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Catálogo ({data.products.length})</div>
              {data.products.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhum produto.</div>
              ) : data.products.map(p => (
                <div key={p.id} className="flex justify-between items-center" style={{ padding: '6px 0', borderBottom: '1px solid var(--border, #eee)' }}>
                  <div className="flex items-center gap-8">
                    {p.image_url && <img src={p.image_url} alt="" style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover' }} />}
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>
                        {p.name} {p.sold_out && <span className="badge pending" style={{ marginLeft: 4 }}>esgotado</span>} {!p.active && <span className="badge expired" style={{ marginLeft: 4 }}>inativo</span>}
                      </div>
                      {(catName(p.category_id) || p.description) && (
                        <div className="text-muted" style={{ fontSize: 11 }}>{catName(p.category_id)}{catName(p.category_id) && p.description ? ' · ' : ''}{p.description}</div>
                      )}
                    </div>
                  </div>
                  <span style={{ fontWeight: 600 }}>{brl(Number(p.price))}</span>
                </div>
              ))}
            </div>

            {/* Pedidos recentes */}
            <div className="card mb-24">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Pedidos recentes</div>
              {data.orders.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhum pedido.</div>
              ) : data.orders.map(o => (
                <div key={o.id} className="flex justify-between items-center" style={{ padding: '6px 0', borderBottom: '1px solid var(--border, #eee)' }}>
                  <div>
                    <div style={{ fontSize: 14 }}>{o.customer_name}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>{d(o.created_at)} · {o.source || 'manual'}</div>
                  </div>
                  <div className="flex items-center gap-8">
                    <span style={{ fontWeight: 600 }}>{brl(Number(o.total))}</span>
                    <span className={`badge ${o.status === 'paid' ? 'paid' : o.status === 'pending' ? 'pending' : 'expired'}`}>{o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between" style={{ padding: '5px 0', fontSize: 13 }}>
      <span className="text-muted">{k}</span><span style={{ fontWeight: 500 }}>{v}</span>
    </div>
  )
}
