'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

const PRICE_LABEL = 'R$ 29,90'
const PLATFORM_WA = '5545998355905' // contato da plataforma p/ ativar a assinatura (Fase 2: pagamento automático)

interface StoreInfo { name?: string; plan?: string; pro_until?: string | null; suspended?: boolean }

function computeAccess(s: StoreInfo) {
  if (!s || s.suspended) return { active: false, suspended: !!s?.suspended, daysLeft: 0, until: null as Date | null }
  const until = s.pro_until ? new Date(s.pro_until) : null
  const active = s.plan === 'pro' && (!until || until > new Date())
  const daysLeft = until ? Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400000)) : null
  return { active, suspended: false, daysLeft, until }
}

export default function Assinatura() {
  const router = useRouter()
  const [store, setStore] = useState<StoreInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/store')
      .then(r => r.json())
      .then(d => { setStore(d?.store ?? null); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  const a = store ? computeAccess(store) : null
  const waMsg = encodeURIComponent(
    `Olá! Quero assinar o Link2Pay (${PRICE_LABEL}/mês)${store?.name ? ` — loja ${store.name}` : ''}.`
  )
  const waLink = `https://wa.me/${PLATFORM_WA}?text=${waMsg}`

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          {a?.active && <a href="/dashboard">← Painel</a>}
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>

      <div className="page" style={{ maxWidth: '560px', marginTop: '32px' }}>
        {loading || !a ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>Carregando...</div>
        ) : a.active ? (
          <>
            <div className="card mb-16" style={{ borderLeft: '3px solid var(--accent)' }}>
              <div style={{ fontWeight: 700, fontSize: '18px' }}>✅ Acesso ativo</div>
              <div className="text-muted" style={{ marginTop: '6px' }}>
                {a.until
                  ? <>Seu acesso está liberado até <strong>{a.until.toLocaleDateString('pt-BR')}</strong>
                      {a.daysLeft != null && <> — faltam <strong>{a.daysLeft} dia{a.daysLeft === 1 ? '' : 's'}</strong>.</>}</>
                  : 'Seu acesso está liberado.'}
              </div>
            </div>
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: '6px' }}>Plano Link2Pay — {PRICE_LABEL}/mês</div>
              <div className="text-muted" style={{ fontSize: '14px' }}>
                Acesso completo: links de pagamento, cardápio com fotos e categorias, vitrine, pedidos e painel.
                Em breve você poderá ativar o <strong>pagamento automático</strong> (Pix automático ou cartão) por aqui.
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="card mb-16" style={{ borderLeft: '3px solid var(--warning)' }}>
              <div style={{ fontWeight: 700, fontSize: '18px' }}>
                {a.suspended ? '⛔ Conta suspensa' : '⏳ Seu período de acesso terminou'}
              </div>
              <div className="text-muted" style={{ marginTop: '6px' }}>
                {a.suspended
                  ? 'Sua conta está suspensa. Fale com a gente para regularizar.'
                  : <>Seu teste acabou. Continue usando o Link2Pay por <strong>{PRICE_LABEL}/mês</strong> — seus produtos e dados continuam salvos.</>}
              </div>
            </div>

            <div className="card">
              <div style={{ fontWeight: 700, fontSize: '22px', marginBottom: '4px' }}>{PRICE_LABEL}<span className="text-muted" style={{ fontSize: '14px', fontWeight: 400 }}> / mês</span></div>
              <div className="text-muted" style={{ fontSize: '14px', marginBottom: '16px' }}>
                Acesso completo, sem taxa por venda. O dinheiro das suas vendas continua caindo direto na sua conta.
              </div>
              <a href={waLink} target="_blank" rel="noreferrer">
                <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px', background: '#075E54', borderColor: 'transparent' }}>
                  📱 Assinar pelo WhatsApp
                </button>
              </a>
              <div className="text-muted" style={{ fontSize: '12px', textAlign: 'center', marginTop: '12px' }}>
                Pagamento automático (Pix automático / cartão) e Pix avulso chegam em breve direto por aqui.
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
