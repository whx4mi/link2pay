'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

interface AdminStore {
  id: string; name: string; slug: string | null; plan: string; pro_until: string | null
  suspended: boolean; whatsapp: string | null; created_at: string; email: string
  orders: number; paid: number; revenue: number
}

function brl(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }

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
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState('')
  const [dates, setDates] = useState<Record<string, string>>({})

  async function load() {
    const r = await fetch('/api/admin/stores')
    if (r.status === 403) { setDenied(true); setLoading(false); return }
    const d = await r.json()
    setStores(d.stores || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function act(storeId: string, body: Record<string, unknown>) {
    setBusy(storeId)
    await fetch('/api/admin/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId, ...body })
    })
    await load()
    setBusy('')
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }); router.push('/login')
  }

  const totals = {
    lojas: stores.length,
    pro: stores.filter(s => !s.suspended && proStatus(s).cls === 'paid').length,
    receita: stores.reduce((a, s) => a + s.revenue, 0)
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>admin</span></div>
        <div className="nav-links">
          <a href="/dashboard">Minha loja</a>
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>
      <div className="page">
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Administração</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>Lojistas, planos e uso da plataforma.</div>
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
            <div className="stat-grid mb-24">
              <div className="stat-card"><div className="value">{totals.lojas}</div><div className="label">Lojistas</div></div>
              <div className="stat-card"><div className="value">{totals.pro}</div><div className="label">Pro ativos</div></div>
              <div className="stat-card"><div className="value">{brl(totals.receita)}</div><div className="label">Receita processada</div></div>
            </div>
            {stores.map(s => {
              const st = proStatus(s)
              return (
                <div key={s.id} className="card mb-16">
                  <div className="flex justify-between items-center" style={{ marginBottom: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{s.name}</div>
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
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 30 })}>+30d Pro</button>
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 90 })}>+90d Pro</button>
                    <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'grant', days: 365 })}>+1 ano</button>
                    <button className="danger" style={{ padding: '6px 12px', fontSize: '13px' }} disabled={busy === s.id} onClick={() => act(s.id, { action: 'revoke' })}>Cancelar plano</button>
                  </div>

                  <div className="flex gap-8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="date"
                      value={dates[s.id] || ''}
                      onChange={e => setDates(prev => ({ ...prev, [s.id]: e.target.value }))}
                      style={{ width: 'auto', padding: '6px 10px' }}
                    />
                    <button
                      className="secondary"
                      style={{ padding: '6px 12px', fontSize: '13px' }}
                      disabled={busy === s.id || !dates[s.id]}
                      onClick={() => act(s.id, { action: 'set_until', until: dates[s.id] })}
                    >Definir validade</button>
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
