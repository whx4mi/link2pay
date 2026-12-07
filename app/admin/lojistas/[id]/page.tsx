'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { segmentLabel } from '@/lib/segments'

function brl(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function dt(s: string) { return new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) }
function d(s: string | null) { return s ? new Date(s).toLocaleDateString('pt-BR') : '—' }

interface Detail {
  can_manage: boolean
  store: {
    id: string; name: string; slug: string | null; whatsapp: string | null; notify_email: string | null
    plan: string; pro_until: string | null; suspended: boolean; segment: string | null
    created_at: string; mp_subscription_id: string | null; has_mp_token: boolean; email: string
  }
  orders: { id: string; customer_name: string; total: number; status: string; source: string | null; created_at: string; paid_at: string | null }[]
  summary: { count: number; paid: number; revenue: number }
  events: { action: string; admin_email: string | null; meta: Record<string, unknown> | null; created_at: string }[]
  notes: { id: string; note: string; admin_id: string; created_at: string }[]
  subEvents: { type: string; amount: number | null; meta: Record<string, unknown> | null; created_at: string }[]
}

export default function Ficha() {
  const params = useParams()
  const id = params?.id as string
  const [d0, setD0] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    const r = await fetch(`/api/admin/stores/${id}`)
    if (r.status === 403) { setDenied(true); setLoading(false); return }
    if (r.ok) setD0(await r.json())
    setLoading(false)
  }
  useEffect(() => { if (id) load() }, [id])

  async function addNote() {
    if (!note.trim()) return
    setSaving(true)
    await fetch(`/api/admin/stores/${id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note })
    })
    setNote('')
    await load()
    setSaving(false)
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>admin</span></div>
        <div className="nav-links"><a href="/admin">← Voltar</a></div>
      </nav>
      <div className="page">
        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : denied ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Acesso restrito.</div>
        ) : !d0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Loja não encontrada.</div>
        ) : (
          <>
            <div className="flex justify-between items-center mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 700 }}>{d0.store.name}</h1>
                <div className="text-muted" style={{ marginTop: 4, fontSize: 13 }}>{d0.store.email}</div>
              </div>
              <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
                {d0.can_manage && <a className="admin-create-link" href={`/admin/lojistas/${id}/gerenciar`} style={{ margin: 0 }}>Gerenciar loja</a>}
                <a className="secondary" href={`/admin/lojistas/${id}/ver`} style={{ padding: '8px 14px' }}>👁️ Ver como lojista</a>
              </div>
            </div>

            {/* Resumo */}
            <div className="stat-grid mb-16">
              <div className="stat-card"><div className="value">{d0.summary.count}</div><div className="label">Pedidos</div></div>
              <div className="stat-card"><div className="value">{d0.summary.paid}</div><div className="label">Pagos</div></div>
              <div className="stat-card"><div className="value">{brl(d0.summary.revenue)}</div><div className="label">GMV</div></div>
            </div>

            {/* Dados */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Dados</div>
              <Row k="Segmento" v={segmentLabel(d0.store.segment)} />
              <Row k="WhatsApp" v={d0.store.whatsapp || '—'} />
              <Row k="E-mail notificação" v={d0.store.notify_email || '—'} />
              <Row k="Vitrine" v={d0.store.slug ? `/loja/${d0.store.slug}` : '—'} />
              <Row k="Token MP" v={d0.store.has_mp_token ? '✅ configurado' : '⚠️ ausente'} />
              <Row k="Plano" v={d0.store.plan} />
              <Row k="Acesso até" v={d(d0.store.pro_until)} />
              <Row k="Assinatura MP" v={d0.store.mp_subscription_id ? 'ativa' : '—'} />
              <Row k="Suspenso" v={d0.store.suspended ? 'sim' : 'não'} />
              <Row k="Cadastro" v={d(d0.store.created_at)} />
            </div>

            {/* Notas */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Notas internas</div>
              <div className="flex gap-8" style={{ marginBottom: 12 }}>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="Adicionar nota..." style={{ flex: 1 }} />
                <button className="primary" onClick={addNote} disabled={saving || !note.trim()} style={{ padding: '6px 14px' }}>Salvar</button>
              </div>
              {d0.notes.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhuma nota.</div>
              ) : d0.notes.map(n => (
                <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border, #eee)' }}>
                  <div style={{ fontSize: 14 }}>{n.note}</div>
                  <div className="text-muted" style={{ fontSize: 11 }}>{dt(n.created_at)}</div>
                </div>
              ))}
            </div>

            {/* Assinatura */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Linha do tempo da assinatura</div>
              {d0.subEvents.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhum evento.</div>
              ) : d0.subEvents.map((e, i) => (
                <div key={i} className="flex justify-between items-center" style={{ padding: '5px 0', fontSize: 13, borderBottom: '1px solid var(--border, #eee)' }}>
                  <span><SubBadge type={e.type} />{e.amount ? ` · ${brl(Number(e.amount))}` : ''}</span>
                  <span className="text-muted" style={{ fontSize: 11 }}>{dt(e.created_at)}</span>
                </div>
              ))}
            </div>

            {/* Auditoria */}
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Histórico administrativo</div>
              {d0.events.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhuma ação registrada.</div>
              ) : d0.events.map((e, i) => (
                <div key={i} className="flex justify-between" style={{ padding: '5px 0', fontSize: 13 }}>
                  <span><strong>{e.action}</strong> {e.admin_email ? `· ${e.admin_email}` : ''}</span>
                  <span className="text-muted" style={{ fontSize: 11 }}>{dt(e.created_at)}</span>
                </div>
              ))}
            </div>

            {/* Pedidos recentes */}
            <div className="card mb-24">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Pedidos recentes</div>
              {d0.orders.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13 }}>Nenhum pedido.</div>
              ) : d0.orders.map(o => (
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

const SUB_LABEL: Record<string, { t: string; c: string }> = {
  trial_started: { t: 'Trial iniciado', c: 'pending' },
  subscribed: { t: 'Assinou', c: 'paid' },
  renewed: { t: 'Renovou', c: 'paid' },
  payment_avulso: { t: 'Pagou avulso', c: 'paid' },
  expired: { t: 'Expirou', c: 'expired' },
  cancelled: { t: 'Cancelou', c: 'expired' },
  access_granted: { t: 'Acesso concedido', c: 'paid' },
  access_revoked: { t: 'Acesso revogado', c: 'expired' },
  suspended: { t: 'Suspenso', c: 'expired' },
  unsuspended: { t: 'Reativado', c: 'paid' },
}

function SubBadge({ type }: { type: string }) {
  const m = SUB_LABEL[type] || { t: type, c: 'pending' }
  return <span className={`badge ${m.c}`}>{m.t}</span>
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between" style={{ padding: '5px 0', fontSize: 13 }}>
      <span className="text-muted">{k}</span><span style={{ fontWeight: 500 }}>{v}</span>
    </div>
  )
}
