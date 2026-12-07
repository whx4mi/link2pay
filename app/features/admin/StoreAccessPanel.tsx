'use client'
import { useState } from 'react'
import type { FormEvent } from 'react'
export default function StoreAccessPanel({ storeId, onUpdated }: { storeId: string; onUpdated: () => Promise<void> }) {
  const [action, setAction] = useState('grant'), [days, setDays] = useState('30'), [until, setUntil] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (['revoke', 'suspend'].includes(action) && !window.confirm(action === 'suspend' ? 'Suspender o acesso desta loja?' : 'Revogar o acesso desta loja?')) return
    setBusy(true); setError(''); setMessage('')
    try {
      const response = await fetch('/api/admin/stores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ storeId, action, days: action === 'grant' ? Number(days) : undefined, until: action === 'set_until' ? until : undefined }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Não foi possível atualizar o acesso.')
      setMessage('Acesso atualizado.'); await onUpdated()
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão.') }
    finally { setBusy(false) }
  }
  return <section className="card mb-24"><h2 className="mb-8">Gerenciar acesso</h2><p className="text-muted mb-16">Escolha a alteração que deseja aplicar a este cliente.</p><form onSubmit={submit}><fieldset disabled={busy} style={{ border: 0, minWidth: 0 }}><div className="module-filters"><div className="field"><label htmlFor="access-action">Ação</label><select id="access-action" value={action} onChange={e => { setAction(e.target.value); setMessage(''); setError('') }}><option value="grant">Estender acesso</option><option value="set_until">Definir validade</option><option value="suspend">Suspender loja</option><option value="unsuspend">Reativar loja</option><option value="revoke">Revogar acesso</option></select></div>{action === 'grant' && <div className="field"><label htmlFor="access-days">Dias adicionais</label><input id="access-days" type="number" min={1} max={3650} value={days} onChange={e => setDays(e.target.value)} required /></div>}{action === 'set_until' && <div className="field"><label htmlFor="access-date">Válido até</label><input id="access-date" type="date" value={until} onChange={e => setUntil(e.target.value)} required /></div>}<button className={['revoke', 'suspend'].includes(action) ? 'danger' : 'primary'} type="submit">{busy ? 'Atualizando...' : 'Aplicar alteração'}</button></div></fieldset></form>{error && <p className="error-msg" role="alert">{error}</p>}{message && <p role="status">{message}</p>}</section>
}
