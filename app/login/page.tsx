'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    setLoading(true)
    setError('')
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    setLoading(false)
    if (res.ok) {
      const data = await res.json()
      router.push(data.redirect_to === '/admin' ? '/admin' : '/dashboard')
    } else {
      const d = await res.json()
      setError(d.error || 'Erro ao fazer login')
    }
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-title">Link<span style={{ color: '#fff' }}>2</span>Pay</div>
        <div className="login-sub">Acesso administrativo</div>

        {error && <div className="error-msg">{error}</div>}

        <div className="field">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="admin@email.com"
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
          />
        </div>

        <div className="field">
          <label>Senha</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
          />
        </div>

        <button
          className="primary"
          style={{ width: '100%', marginTop: '8px', padding: '12px' }}
          onClick={handleLogin}
          disabled={loading}
        >
          {loading ? 'Entrando...' : 'Entrar'}
        </button>

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '13px' }} className="text-muted">
          Não tem conta? <a href="/signup">Criar agora</a>
        </div>
      </div>
    </div>
  )
}
