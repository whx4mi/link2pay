'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function SignupPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSignup() {
    setLoading(true)
    setError('')
    setInfo('')
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    const d = await res.json()
    setLoading(false)
    if (!res.ok) {
      setError(d.error || 'Erro ao criar conta')
      return
    }
    if (d.needsConfirmation) {
      setInfo('Conta criada! Confirme o email enviado e depois faça login.')
      return
    }
    router.push('/onboarding')
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-title">Link<span style={{ color: '#fff' }}>2</span>Pay</div>
        <div className="login-sub">Criar conta de lojista</div>

        {error && <div className="error-msg">{error}</div>}
        {info && (
          <div style={{ background: 'rgba(0,224,150,0.1)', border: '1px solid var(--accent)', color: 'var(--accent)', padding: '10px 14px', borderRadius: 'var(--radius)', marginBottom: '12px', fontSize: '13px' }}>
            {info}
          </div>
        )}

        <div className="field">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="voce@email.com"
            onKeyDown={e => e.key === 'Enter' && handleSignup()}
          />
        </div>

        <div className="field">
          <label>Senha</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="mínimo 6 caracteres"
            onKeyDown={e => e.key === 'Enter' && handleSignup()}
          />
        </div>

        <button
          className="primary"
          style={{ width: '100%', marginTop: '8px', padding: '12px' }}
          onClick={handleSignup}
          disabled={loading}
        >
          {loading ? 'Criando...' : 'Criar conta'}
        </button>

        <a href="/documentacao">
          <button className="secondary" style={{ width: '100%', marginTop: '10px', padding: '12px' }}>
            📘 Ver a documentação
          </button>
        </a>

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '13px' }} className="text-muted">
          Já tem conta? <a href="/login">Entrar</a>
        </div>
      </div>
    </div>
  )
}
