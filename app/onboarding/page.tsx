'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function Onboarding() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [segment, setSegment] = useState('outros')
  const [whatsapp, setWhatsapp] = useState('')
  const [notifyEmail, setNotifyEmail] = useState('')
  const [mpToken, setMpToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function save() {
    if (!name || !mpToken) {
      setError('Preencha o nome da loja e o Access Token do Mercado Pago.')
      return
    }
    setLoading(true)
    setError('')
    const res = await fetch('/api/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        segment,
        whatsapp,
        notify_email: notifyEmail,
        mp_access_token: mpToken
      })
    })
    setLoading(false)
    if (res.ok) {
      router.push('/dashboard')
    } else {
      const d = await res.json()
      setError(d.error || 'Erro ao salvar a loja')
    }
  }

  return (
    <div className="page" style={{ maxWidth: '560px', marginTop: '40px' }}>
      <div className="mb-24">
        <div className="login-title" style={{ fontSize: '28px' }}>Link<span style={{ color: 'var(--accent)' }}>2</span>Pay</div>
        <h1 style={{ fontSize: '22px', fontWeight: 700, marginTop: '16px' }}>Configure sua loja</h1>
        <div className="text-muted" style={{ marginTop: '4px' }}>
          Só falta isso pra começar a gerar links de pagamento.
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}

      <div className="card mb-16">
        <div className="field">
          <label>Nome da loja *</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Lanchonete da Maria" />
        </div>
        <div className="field">
          <label>O que você vende?</label>
          <select value={segment} onChange={e => setSegment(e.target.value)}>
            <option value="food">Comida / Delivery</option>
            <option value="moda">Moda / Acessórios</option>
            <option value="servicos">Serviços</option>
            <option value="outros">Outros</option>
          </select>
        </div>
        <div className="field">
          <label>WhatsApp (opcional)</label>
          <input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="(45) 99999-9999" />
        </div>
        <div className="field">
          <label>Email para avisos de pagamento (opcional)</label>
          <input type="email" value={notifyEmail} onChange={e => setNotifyEmail(e.target.value)} placeholder="voce@email.com" />
        </div>
      </div>

      <div className="card mb-24">
        <div style={{ fontWeight: 600, marginBottom: '8px' }}>Conta Mercado Pago</div>
        <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
          Cole o <strong>Access Token de produção</strong> da sua conta (Mercado Pago → Developers →
          suas integrações → Credenciais de produção). É com ele que o dinheiro cai na sua conta.
          Guardamos criptografado.
        </div>
        <div className="field">
          <label>Access Token *</label>
          <input value={mpToken} onChange={e => setMpToken(e.target.value)} placeholder="APP_USR-..." />
        </div>
      </div>

      <button
        className="primary"
        style={{ width: '100%', padding: '14px', fontSize: '16px' }}
        onClick={save}
        disabled={loading}
      >
        {loading ? 'Salvando...' : 'Salvar e começar'}
      </button>
    </div>
  )
}
