'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

const PRICE_LABEL = 'R$ 29,90'
const PLATFORM_WA = '5545998355905' // contato de suporte da plataforma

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
  const [busy, setBusy] = useState('')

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

  // Chama a rota de billing e redireciona para o checkout do Mercado Pago.
  async function go(path: string) {
    setBusy(path)
    try {
      const res = await fetch(path, { method: 'POST' })
      const d = await res.json()
      if (res.ok && d.init_point) { window.location.href = d.init_point }
      else { alert(d.error || 'Não foi possível continuar. Tente novamente.'); setBusy('') }
    } catch {
      alert('Falha de conexão. Tente novamente.'); setBusy('')
    }
  }

  const a = store ? computeAccess(store) : null
  const waLink = `https://wa.me/${PLATFORM_WA}?text=${encodeURIComponent('Olá! Preciso de ajuda com a assinatura do Link2Pay.')}`

  const SubscribeButton = (
    <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px' }}
      onClick={() => go('/api/billing/subscribe')} disabled={!!busy}>
      {busy === '/api/billing/subscribe' ? 'Abrindo...' : '🔁 Assinar com cobrança automática'}
    </button>
  )
  const PayOnceButton = (
    <button className="secondary" style={{ width: '100%', padding: '14px', fontSize: '15px', marginTop: '10px' }}
      onClick={() => go('/api/billing/pay-once')} disabled={!!busy}>
      {busy === '/api/billing/pay-once' ? 'Abrindo...' : `Pagar 1 mês avulso (${PRICE_LABEL})`}
    </button>
  )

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
                  ? <>Liberado até <strong>{a.until.toLocaleDateString('pt-BR')}</strong>
                      {a.daysLeft != null && <> — faltam <strong>{a.daysLeft} dia{a.daysLeft === 1 ? '' : 's'}</strong>.</>}</>
                  : 'Seu acesso está liberado.'}
              </div>
            </div>
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Plano Link2Pay — {PRICE_LABEL}/mês</div>
              <div className="text-muted" style={{ fontSize: '14px', marginBottom: '16px' }}>
                Acesso completo. Ative a <strong>cobrança automática</strong> (Pix Automático ou cartão) e não se preocupe mais com renovação.
              </div>
              {SubscribeButton}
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
                  : <>Continue usando o Link2Pay por <strong>{PRICE_LABEL}/mês</strong> — seus produtos e dados continuam salvos.</>}
              </div>
            </div>

            {!a.suspended && (
              <div className="card">
                <div style={{ fontWeight: 700, fontSize: '22px', marginBottom: '4px' }}>{PRICE_LABEL}<span className="text-muted" style={{ fontSize: '14px', fontWeight: 400 }}> / mês</span></div>
                <div className="text-muted" style={{ fontSize: '14px', marginBottom: '16px' }}>
                  Sem taxa por venda. O dinheiro das suas vendas continua caindo direto na sua conta.
                </div>
                {SubscribeButton}
                {PayOnceButton}
                <div className="text-muted" style={{ fontSize: '12px', textAlign: 'center', marginTop: '12px' }}>
                  Cobrança automática = Pix Automático ou cartão, renovação sem você precisar lembrar.
                </div>
              </div>
            )}
          </>
        )}

        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <a href={waLink} target="_blank" rel="noreferrer" className="text-muted" style={{ fontSize: '13px' }}>
            Precisa de ajuda? Fale no WhatsApp
          </a>
        </div>
      </div>
    </>
  )
}
