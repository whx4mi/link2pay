'use client'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { SEGMENTS } from '@/lib/segments'
import { parseManagedCustomer } from '@/lib/managedOnboarding'

export default function NewManagedStore() {
  const router = useRouter()
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [slug, setSlug] = useState(''), [segment, setSegment] = useState('outros'), [whatsapp, setWhatsapp] = useState('')
  const [servicePackage, setPackage] = useState('setup'), [setupFee, setSetupFee] = useState('0'), [supportFee, setSupportFee] = useState('0'), [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  async function save(e: FormEvent) {
    e.preventDefault()
    let input
    try { input = parseManagedCustomer({ name, email, slug, segment, whatsapp, package: servicePackage, setup_fee: Number(setupFee.replace(',', '.')), support_monthly_fee: Number(supportFee.replace(',', '.')), notes }) }
    catch (e) { setError(e instanceof Error ? e.message : 'Revise o cadastro.'); return }
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/admin/onboarding', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível cadastrar o lojista.')
      router.push(`/admin/lojistas/${data.id}/gerenciar`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setBusy(false) }
  }
  return <main className="page" style={{ maxWidth: 680 }}>
    <a href="/admin">← Painel Admin</a><h1 className="mb-16">Cadastrar lojista</h1>
    <p className="text-muted mb-24">Cadastre o cliente, prepare a loja e envie o convite quando estiver pronta. Ele definirá a própria senha.</p>
    {error && <div role="alert" className="error-msg">{error}</div>}
    <form onSubmit={save}><fieldset disabled={busy || !ready} style={{ border: 0, minWidth: 0 }}>
      <div className="card mb-16">
        <div className="field"><label htmlFor="managed-name">Nome da loja</label><input id="managed-name" value={name} onChange={e => setName(e.target.value)} required maxLength={120} /></div>
        <div className="field"><label htmlFor="managed-email">E-mail do proprietário</label><input id="managed-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} /></div>
        <div className="field"><label htmlFor="managed-slug">Link da vitrine</label><input id="managed-slug" value={slug} onChange={e => setSlug(e.target.value.toLowerCase())} required maxLength={40} placeholder="ex.: mercado-do-bairro" /><p className="text-muted">/loja/{slug || 'nome-da-loja'}</p></div>
        <div className="field"><label htmlFor="managed-segment">Segmento</label><select id="managed-segment" value={segment} onChange={e => setSegment(e.target.value)}>{SEGMENTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
        <div className="field"><label htmlFor="managed-phone">WhatsApp</label><input id="managed-phone" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} maxLength={60} /></div>
      </div>
      <div className="card mb-16"><h2 className="mb-16">Serviço contratado</h2>
        <div className="field"><label htmlFor="managed-package">Pacote</label><select id="managed-package" value={servicePackage} onChange={e => setPackage(e.target.value)}><option value="setup">Implantação da loja</option><option value="setup_support">Implantação + suporte contínuo</option></select></div>
        <div className="field"><label htmlFor="managed-setup">Valor da implantação (R$)</label><input id="managed-setup" value={setupFee} onChange={e => setSetupFee(e.target.value)} inputMode="decimal" required /></div>
        {servicePackage === 'setup_support' && <div className="field"><label htmlFor="managed-support">Suporte mensal (R$)</label><input id="managed-support" value={supportFee} onChange={e => setSupportFee(e.target.value)} inputMode="decimal" required /></div>}
        <div className="field"><label htmlFor="managed-notes">Observações do atendimento</label><textarea id="managed-notes" value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} rows={3} /></div>
        <p className="text-muted">Valores para acompanhamento comercial, cobrados à parte. A assinatura do sistema mantém o período de teste de 60 dias.</p>
      </div>
      <button className="primary" type="submit">{busy ? 'Cadastrando...' : 'Cadastrar e preparar loja'}</button>
    </fieldset></form>
  </main>
}
