'use client'
import { useEffect, useState } from 'react'

interface Adm { user_id: string; role: string; active: boolean; email: string; created_at: string }
const ROLES = ['owner', 'ops', 'suporte']
const ROLE_DESC: Record<string, string> = {
  owner: 'Tudo, incluindo gerir admins',
  ops: 'Gerir lojistas e ver métricas',
  suporte: 'Somente leitura + notas',
}

export default function Equipe() {
  const [admins, setAdmins] = useState<Adm[]>([])
  const [me, setMe] = useState('')
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('ops')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const r = await fetch('/api/admin/admins')
    if (r.status === 403) { setDenied(true); setLoading(false); return }
    const d = await r.json()
    setAdmins(d.admins || []); setMe(d.me || '')
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function add() {
    setBusy(true); setMsg('')
    const r = await fetch('/api/admin/admins', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role })
    })
    const d = await r.json()
    if (!r.ok) setMsg(d.error || 'Erro')
    else { setEmail(''); await load() }
    setBusy(false)
  }

  async function remove(userId: string) {
    if (!confirm('Remover este admin?')) return
    setBusy(true); setMsg('')
    const r = await fetch('/api/admin/admins', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    })
    const d = await r.json()
    if (!r.ok) setMsg(d.error || 'Erro')
    else await load()
    setBusy(false)
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>admin</span></div>
        <div className="nav-links"><a href="/admin">← Voltar</a></div>
      </nav>
      <div className="page">
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Equipe da plataforma</h1>
          <div className="text-muted" style={{ marginTop: 4 }}>Quem pode acessar o painel de admin.</div>
        </div>

        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : denied ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>Acesso restrito.</div>
        ) : (
          <>
            <div className="card mb-16">
              <div style={{ fontWeight: 700, marginBottom: 10 }}>Adicionar admin</div>
              <div className="text-muted" style={{ fontSize: 12, marginBottom: 10 }}>A pessoa precisa já ter uma conta Link2Pay com este e-mail.</div>
              <div className="flex gap-8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@exemplo.com" style={{ flex: '1 1 220px' }} />
                <select value={role} onChange={e => setRole(e.target.value)} style={{ width: 'auto', padding: '8px 10px' }}>
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <button className="primary" onClick={add} disabled={busy || !email.trim()} style={{ padding: '8px 16px' }}>Adicionar</button>
              </div>
              <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>{ROLE_DESC[role]}</div>
              {msg && <div style={{ color: '#e0524d', fontSize: 13, marginTop: 8 }}>{msg}</div>}
            </div>

            <div className="card">
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Admins ({admins.filter(a => a.active).length} ativos)</div>
              {admins.map(a => (
                <div key={a.user_id} className="flex justify-between items-center" style={{ padding: '8px 0', borderBottom: '1px solid var(--border, #eee)', opacity: a.active ? 1 : 0.5 }}>
                  <div>
                    <div style={{ fontWeight: 500 }}>{a.email} {a.user_id === me && <span className="text-muted" style={{ fontSize: 11 }}>(você)</span>}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>{a.active ? '' : 'inativo · '}desde {new Date(a.created_at).toLocaleDateString('pt-BR')}</div>
                  </div>
                  <div className="flex items-center gap-8">
                    <span className={`badge ${a.role === 'owner' ? 'paid' : a.role === 'ops' ? 'pending' : 'expired'}`}>{a.role}</span>
                    {a.active && a.user_id !== me && (
                      <button className="danger" style={{ padding: '4px 10px', fontSize: 13 }} disabled={busy} onClick={() => remove(a.user_id)}>Remover</button>
                    )}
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
