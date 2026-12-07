'use client'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase/client'

async function acceptAccess() {
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  if (url.hash || url.search) window.history.replaceState(window.history.state, '', '/definir-senha')
  const invalid = () => new Error('Este convite expirou ou não é válido. Solicite um novo acesso.')
  if (hash.has('error') || hash.has('error_code') || url.searchParams.has('error')) throw invalid()
  const db = supabaseBrowser()
  let authError
  if (hash.get('access_token') && hash.get('refresh_token')) {
    authError = (await db.auth.setSession({ access_token: hash.get('access_token')!, refresh_token: hash.get('refresh_token')! })).error
  } else if (url.searchParams.has('token_hash')) {
    if (!['invite', 'recovery'].includes(url.searchParams.get('type') || '')) throw invalid()
    authError = (await db.auth.verifyOtp({ token_hash: url.searchParams.get('token_hash')!, type: url.searchParams.get('type') as 'invite' | 'recovery' })).error
  } else if (url.searchParams.get('code')) {
    authError = (await db.auth.exchangeCodeForSession(url.searchParams.get('code')!)).error
  } else if (hash.has('access_token') || hash.has('refresh_token')) throw invalid()
  if (authError) throw invalid()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) throw new Error('Abra o link recebido no e-mail para definir sua senha.')
  return user.email || ''
}

export default function DefinePassword() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const initialization = useRef<Promise<string> | null>(null)
  useEffect(() => {
    let disposed = false
    initialization.current ??= acceptAccess()
    initialization.current.then(email => { if (!disposed) { setEmail(email); setReady(true) } }).catch(e => { if (!disposed) setError(e.message) })
    return () => { disposed = true }
  }, [])
  async function save(e: FormEvent) {
    e.preventDefault()
    if (password !== repeat) { setError('As senhas precisam ser iguais.'); return }
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/auth/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível definir a senha.')
      router.replace('/dashboard'); router.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setBusy(false) }
  }
  return <main className="page" style={{ maxWidth: 480 }}>
    <h1>Defina sua senha</h1>
    <p className="text-muted mb-24">Sua loja foi preparada para você. Crie sua senha para acessar o painel.</p>
    {error && <div className="error-msg" role="alert">{error}</div>}
    {ready && <form onSubmit={save} className="card">
      <p className="mb-16">Conta: {email}</p>
      <div className="field"><label htmlFor="new-password">Nova senha</label><input id="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></div>
      <div className="field"><label htmlFor="repeat-password">Repita a senha</label><input id="repeat-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={repeat} onChange={e => setRepeat(e.target.value)} disabled={busy} /></div>
      <button className="primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar senha e entrar'}</button>
    </form>}
    {!ready && !error && <p role="status">Validando seu acesso...</p>}
  </main>
}
