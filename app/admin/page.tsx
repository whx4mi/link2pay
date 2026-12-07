'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

interface AdminStore {
  id: string; name: string; slug: string | null; plan: string; pro_until: string | null
  suspended: boolean; whatsapp: string | null; created_at: string; email: string
  orders: number; paid: number; revenue: number
}

interface Metrics {
  negocio: {
    mrr: number; precoMensal: number
    assinantes: number; trials: number; expiradas: number; suspensas: number
    novos7: number; novos30: number
    conversao: number | null; elegiveis: number; convertidas: number
    vencendo7: number; vencendo14: number
    vencendoLista: { id: string; name: string; pro_until: string; dias: number }[]
  }
  produto: {
    gmv: number; pedidosPagos: number; ticketMedio: number; pedidos30: number; pedidosTotal: number
    ativas7: number; ativas30: number; inativas: number; totalLojas: number
    topLojistas: { id: string; name: string; revenue: number; paid: number }[]
    porSegmento: Record<string, number>
    adocao: { selfservice: number; pay_on_delivery: number; open_amount: number }
    bySource: Record<string, number>
  }
  assinatura: {
    novosAssin30: number; renov30: number; churn30: number; churnRate: number | null
    serie: { mes: string; novos: number; churn: number }[]
  }
  operacional: { semTokenCount: number; semToken: { id: string; name: string }[]; suspensas: number }
}

function brl(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function pct(v: number | null) { return v == null ? '—' : `${Math.round(v * 100)}%` }

function proStatus(s: AdminStore): { label: string; cls: string } {
  if (s.suspended) return { label: 'Suspenso', cls: 'expired' }
  if (s.plan !== 'pro') return { label: 'Free', cls: 'pending' }
  if (!s.pro_until) return { label: 'Pro (sem prazo)', cls: 'paid' }
  const ms = new Date(s.pro_until).getTime() - Date.now()
  if (ms <= 0) return { label: 'Pro expirado', cls: 'expired' }
  return { label: `Pro · ${Math.ceil(ms / 86400000)}d restantes`, cls: 'paid' }
}

export default function Admin() {
  const router = useRouter()
  const [stores, setStores] = useState<AdminStore[]>([])
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [canManage, setCanManage] = useState(false)
  const [busy, setBusy] = useState('')
  const [dates, setDates] = useState<Record<string, string>>({})

  async function load() {
    const r = await fetch('/api/admin/stores')
    if (r.status === 403) { setDenied(true); setLoading(false); return }
    const d = await r.json()
    setStores(d.stores || [])
    setCanManage(!!d.can_manage)
    const rm = await fetch('/api/admin/metrics')
    if (rm.ok) setMetrics(await rm.json())
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function act(storeId: string, body: Record<string, unknown>) {
    setBusy(storeId)
    await fetch('/api/admin/stores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId, ...body })
    })
    await load()
    setBusy('')
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }); router.push('/login')
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>admin</span></div>
        <div className="nav-links">
          <a href="/admin/equipe">Equipe</a>
          <a href="/dashboard">Minha loja</a>
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>
      <div className="page">
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Visão geral</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>O negócio Link2Pay e a saúde da plataforma.</div>
          {canManage && <a href="/admin/lojistas/novo" className="admin-create-link">+ Cadastrar lojista</a>}
        </div>

        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : denied ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
            <div style={{ fontWeight: 600, marginBottom: '6px' }}>Acesso restrito</div>
            <div className="text-muted" style={{ fontSize: '13px' }}>Sua conta não é administradora da plataforma.</div>
          </div>
        ) : (
          <>
            {metrics && (
              <>
                {/* Herói: MRR */}
                <div className="card mb-16" style={{ background: 'var(--accent, #00a86b)', color: '#fff' }}>
                  <div style={{ fontSize: '13px', opacity: 0.85 }}>Receita recorrente (MRR)</div>
                  <div style={{ fontSize: '34px', fontWeight: 800, lineHeight: 1.1 }}>{brl(metrics.negocio.mrr)}</div>
                  <div style={{ fontSize: '13px', opacity: 0.85, marginTop: 4 }}>
                    {metrics.negocio.assinantes} assinantes × {brl(metrics.negocio.precoMensal)}
                  </div>
                </div>

                {/* Bloco A: negócio */}
                <div className="stat-grid mb-16">
                  <div className="stat-card"><div className="value">{metrics.negocio.assinantes}</div><div className="label">Assinantes</div></div>
                  <div className="stat-card"><div className="value">{metrics.negocio.trials}</div><div className="label">Em trial</div></div>
                  <div className="stat-card"><div className="value">{metrics.negocio.expiradas}</div><div className="label">Sem acesso</div></div>
                  <div className="stat-card"><div className="value">{pct(metrics.negocio.conversao)}</div><div className="label">Conversão trial→pago</div></div>
                  <div className="stat-card"><div className="value">{metrics.negocio.novos30}</div><div className="label">Novos (30d)</div></div>
                </div>

                {/* Fluxo de assinatura (baseado em eventos) */}
                <div className="stat-grid mb-16">
                  <div className="stat-card"><div className="value">{metrics.assinatura.novosAssin30}</div><div className="label">Novos assinantes (30d)</div></div>
                  <div className="stat-card"><div className="value">{metrics.assinatura.renov30}</div><div className="label">Renovações (30d)</div></div>
                  <div className="stat-card"><div className="value">{metrics.assinatura.churn30}</div><div className="label">Churn (30d)</div></div>
                  <div className="stat-card"><div className="value">{pct(metrics.assinatura.churnRate)}</div><div className="label">Taxa de churn</div></div>
                </div>

                {/* Fluxo 6 meses (mini-barras: novos vs churn) */}
                <div className="card mb-16">
                  <div style={{ fontWeight: 700, marginBottom: 10 }}>Assinaturas — últimos 6 meses</div>
                  <div className="flex" style={{ gap: 14, alignItems: 'flex-end', height: 90 }}>
                    {(() => {
                      const max = Math.max(1, ...metrics.assinatura.serie.flatMap(m => [m.novos, m.churn]))
                      return metrics.assinatura.serie.map((m, i) => (
                        <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                          <div className="flex" style={{ gap: 3, alignItems: 'flex-end', justifyContent: 'center', height: 64 }}>
                            <div title={`novos: ${m.novos}`} style={{ width: 12, height: `${(m.novos / max) * 64}px`, background: 'var(--accent, #00a86b)', borderRadius: 2 }} />
                            <div title={`churn: ${m.churn}`} style={{ width: 12, height: `${(m.churn / max) * 64}px`, background: '#e0524d', borderRadius: 2 }} />
                          </div>
                          <div className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>{m.mes}</div>
                        </div>
                      ))
                    })()}
                  </div>
                  <div className="text-muted" style={{ fontSize: 11, marginTop: 8 }}>
                    <span style={{ color: 'var(--accent, #00a86b)' }}>■</span> novos · <span style={{ color: '#e0524d' }}>■</span> churn
                  </div>
                </div>

                {/* Trials vencendo */}
                {metrics.negocio.vencendoLista.length > 0 && (
                  <div className="card mb-16">
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>⏰ Trials vencendo (14 dias)</div>
                    {metrics.negocio.vencendoLista.map(v => (
                      <div key={v.id} className="flex justify-between items-center" style={{ padding: '6px 0', borderBottom: '1px solid var(--border, #eee)' }}>
                        <a href={`/admin/lojistas/${v.id}`}>{v.name}</a>
                        <span className={`badge ${v.dias <= 7 ? 'expired' : 'pending'}`}>{v.dias}d</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bloco B: produto */}
                <div className="stat-grid mb-16">
                  <div className="stat-card"><div className="value">{brl(metrics.produto.gmv)}</div><div className="label">GMV processado</div></div>
                  <div className="stat-card"><div className="value">{brl(metrics.produto.ticketMedio)}</div><div className="label">Ticket médio</div></div>
                  <div className="stat-card"><div className="value">{metrics.produto.ativas30}</div><div className="label">Lojas ativas (30d)</div></div>
                  <div className="stat-card"><div className="value">{metrics.produto.inativas}</div><div className="label">Inativas</div></div>
                  <div className="stat-card"><div className="value">{metrics.produto.pedidos30}</div><div className="label">Pedidos (30d)</div></div>
                </div>

                {/* Top lojistas + operacional */}
                <div className="flex gap-8 mb-24" style={{ flexWrap: 'wrap' }}>
                  <div className="card" style={{ flex: '1 1 320px' }}>
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>Top lojistas (GMV)</div>
                    {metrics.produto.topLojistas.length === 0 ? (
                      <div className="text-muted" style={{ fontSize: 13 }}>Sem vendas ainda.</div>
                    ) : metrics.produto.topLojistas.map((t, i) => (
                      <div key={t.id} className="flex justify-between items-center" style={{ padding: '5px 0' }}>
                        <a href={`/admin/lojistas/${t.id}`}>{i + 1}. {t.name}</a>
                        <span style={{ fontWeight: 600 }}>{brl(t.revenue)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="card" style={{ flex: '1 1 240px' }}>
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>Atenção</div>
                    <div className="flex justify-between" style={{ padding: '5px 0' }}>
                      <span className="text-muted">Sem token MP</span><span style={{ fontWeight: 600 }}>{metrics.operacional.semTokenCount}</span>
                    </div>
                    <div className="flex justify-between" style={{ padding: '5px 0' }}>
                      <span className="text-muted">Suspensas</span><span style={{ fontWeight: 600 }}>{metrics.operacional.suspensas}</span>
                    </div>
                    <div className="flex justify-between" style={{ padding: '5px 0' }}>
                      <span className="text-muted">Segmentos</span>
                      <span style={{ fontWeight: 600, fontSize: 12 }}>{Object.entries(metrics.produto.porSegmento).map(([k, v]) => `${k}:${v}`).join(' · ')}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Exportar CSV</div>
              <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
                <a className="secondary" href="/api/admin/export?type=lojistas" style={{ padding: '6px 12px', fontSize: 13 }}>Lojistas</a>
                <a className="secondary" href="/api/admin/export?type=pedidos&days=90" style={{ padding: '6px 12px', fontSize: 13 }}>Pedidos (90d)</a>
                <a className="secondary" href="/api/admin/export?type=mensalidades&days=180" style={{ padding: '6px 12px', fontSize: 13 }}>Mensalidades (180d)</a>
              </div>
            </div>

            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: 12 }}>Lojistas ({stores.length})</h2>
            {stores.map(s => {
              const st = proStatus(s)
              return (
                <div key={s.id} className="card mb-16">
                  <div className="flex justify-between items-center" style={{ marginBottom: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}><a href={`/admin/lojistas/${s.id}`}>{s.name}</a></div>
                      <div className="text-muted" style={{ fontSize: '12px' }}>{s.email}</div>
                    </div>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                  <div className="text-muted" style={{ fontSize: '12px', marginBottom: '12px' }}>
                    {s.orders} pedidos · {s.paid} pagos · {brl(s.revenue)} · desde {new Date(s.created_at).toLocaleDateString('pt-BR')}
                    {s.pro_until && <> · Pro até {new Date(s.pro_until).toLocaleDateString('pt-BR')}</>}
                    {s.slug && <> · <a href={`/loja/${s.slug}`} target="_blank" rel="noreferrer">vitrine</a></>}
                  </div>

                  <div className="flex gap-8" style={{ flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px' }}>
                    {canManage && <a href={`/admin/lojistas/${s.id}/gerenciar`} className="admin-create-link" style={{ margin: 0 }}>Gerenciar loja</a>}
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 30 })}>+30d Pro</button>
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 90 })}>+90d Pro</button>
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 365 })}>+1 ano</button>
                    <button className="danger" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'revoke' })}>Cancelar plano</button>
                  </div>

                  <div className="flex gap-8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <input type="date" value={dates[s.id] || ''} onChange={e => setDates(prev => ({ ...prev, [s.id]: e.target.value }))} style={{ width: 'auto', padding: '6px 10px' }} />
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id || !dates[s.id]} onClick={() => act(s.id, { action: 'set_until', until: dates[s.id] })}>Definir validade</button>
                    {s.suspended ? (
                      <button className="primary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'unsuspend' })}>Reativar</button>
                    ) : (
                      <button className="danger" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'suspend' })}>Suspender</button>
                    )}
                  </div>
                </div>
              )
            })}
            {stores.length === 0 && (<div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Nenhum lojista ainda.</div>)}
          </>
        )}
      </div>
    </>
  )
}
