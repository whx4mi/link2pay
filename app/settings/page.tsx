'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

// Normaliza igual ao slugify do servidor, para o preview ao vivo.
function normalizeSlug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export default function Settings() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [notifyEmail, setNotifyEmail] = useState('')
  const [mpToken, setMpToken] = useState('')
  const [hasToken, setHasToken] = useState(false)
  const [plan, setPlan] = useState('free')
  const [slug, setSlug] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/store')
      .then(r => r.json())
      .then(d => {
        if (d.store) {
          setName(d.store.name || '')
          setWhatsapp(d.store.whatsapp || '')
          setNotifyEmail(d.store.notify_email || '')
          setHasToken(!!d.store.has_mp_token)
          setPlan(d.store.plan || 'free')
          setSlug(d.store.slug || '')
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  async function save() {
    if (!name) { setError('O nome da loja é obrigatório.'); return }
    setSaving(true)
    setError('')
    setMsg('')
    const body: Record<string, string> = { name, whatsapp, notify_email: notifyEmail }
    if (mpToken) body.mp_access_token = mpToken
    if (slug.trim()) body.slug = slug
    const res = await fetch('/api/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    setSaving(false)
    if (res.ok) {
      setMsg('Salvo com sucesso!')
      if (slug.trim()) setSlug(normalizeSlug(slug))
      if (mpToken) { setHasToken(true); setMpToken('') }
    } else {
      const d = await res.json()
      setError(d.error || 'Erro ao salvar')
    }
  }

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

      <div className="page" style={{ maxWidth: '560px' }}>
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Configurações da loja</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>Edite os dados e atualize seu token do Mercado Pago.</div>
        </div>

        {error && <div className="error-msg">{error}</div>}
        {msg && (
          <div style={{ background: 'rgba(0,224,150,0.1)', border: '1px solid var(--accent)', color: 'var(--accent)', padding: '10px 14px', borderRadius: 'var(--radius)', marginBottom: '12px', fontSize: '13px' }}>
            {msg}
          </div>
        )}

        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Carregando...</div>
        ) : (
          <>
            <div className="card mb-16">
              <div className="flex justify-between items-center">
                <div>
                  <div style={{ fontWeight: 600 }}>Plano {plan === 'pro' ? 'Pro' : 'Free'}</div>
                  <div className="text-muted" style={{ fontSize: '13px', marginTop: '2px' }}>
                    {plan === 'pro' ? 'Links ilimitados.' : 'Até 10 links por mês. Fale com a gente para liberar o Pro.'}
                  </div>
                </div>
                <span className={`badge ${plan === 'pro' ? 'paid' : 'pending'}`}>{plan === 'pro' ? 'PRO' : 'FREE'}</span>
              </div>
              {slug && (
                <div style={{ marginTop: '14px' }}>
                  <label>Sua vitrine pública</label>
                  <div className="link-box">
                    <span className="url">{(process.env.NEXT_PUBLIC_URL || '') + '/loja/' + slug}</span>
                    <a href={`/loja/${slug}`} target="_blank" rel="noreferrer">
                      <button className="secondary" style={{ whiteSpace: 'nowrap', padding: '6px 14px' }}>Abrir</button>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="card mb-16">
              <div className="field">
                <label>Nome da loja *</label>
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Lanchonete da Maria" />
              </div>
              <div className="field">
                <label>Link da vitrine (personalizado)</label>
                <input value={slug} onChange={e => setSlug(e.target.value)} placeholder="andreproducoes" />
                <div className="text-muted" style={{ fontSize: '12px', marginTop: '6px' }}>
                  Ficará: <span style={{ color: 'var(--accent)' }}>
                    {((typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_URL || '')))}/loja/{normalizeSlug(slug) || 'sualoja'}
                  </span>
                </div>
                <div className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                  ⚠️ Ao trocar o link, o endereço antigo deixa de funcionar. Avise quem já tem o link salvo.
                </div>
              </div>
              <div className="field">
                <label>WhatsApp</label>
                <input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="(45) 99999-9999" />
              </div>
              <div className="field">
                <label>Email para avisos de pagamento</label>
                <input type="email" value={notifyEmail} onChange={e => setNotifyEmail(e.target.value)} placeholder="voce@email.com" />
              </div>
            </div>

            <div className="card mb-24">
              <div style={{ fontWeight: 600, marginBottom: '8px' }}>Conta Mercado Pago</div>
              <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                {hasToken ? '✓ Token configurado. Preencha abaixo só se quiser substituí-lo.' : 'Cole o Access Token de produção da sua conta.'}
              </div>
              <div className="field">
                <label>Access Token {hasToken ? '(novo)' : '*'}</label>
                <input value={mpToken} onChange={e => setMpToken(e.target.value)} placeholder="APP_USR-..." />
              </div>
            </div>

            <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px' }} onClick={save} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
