'use client'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'next/navigation'
import { parseServiceProfile } from '@/lib/managedOnboarding'

interface ServiceData {
  email: string; account_activated: boolean
  profile: { package: string; setup_fee: number; support_monthly_fee: number; notes: string; status: string; invited_at: string | null; delivered_at: string | null }
  checklist: { products: number; checkout_enabled: boolean; payment_configured: boolean; access_active: boolean }
}

export default function ManagedService() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<ServiceData | null>(null)
  const [servicePackage, setPackage] = useState('setup'), [setupFee, setSetupFee] = useState('0'), [supportFee, setSupportFee] = useState('0'), [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [loadKey, setLoadKey] = useState(0)
  const endpoint = `/api/admin/stores/${id}/service`
  useEffect(() => {
    const controller = new AbortController()
    fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async r => {
      const value = await r.json()
      if (!r.ok) throw new Error(value.error || 'Não foi possível carregar o serviço.')
      if (!controller.signal.aborted) { setData(value); setPackage(value.profile.package); setSetupFee(String(value.profile.setup_fee)); setSupportFee(String(value.profile.support_monthly_fee)); setNotes(value.profile.notes) }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [endpoint, loadKey])
  async function act(action: string, profile?: object) {
    setBusy(true); setError(''); setMessage('')
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...profile }) })
      const value = await res.json()
      if (!res.ok) throw new Error(value.error || 'Não foi possível concluir o atendimento.')
      setMessage(value.warning || (action === 'save' ? 'Serviço salvo.' : 'Acesso enviado ao e-mail do lojista.'))
      setLoadKey(k => k + 1)
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setBusy(false) }
  }
  function save(e: FormEvent) {
    e.preventDefault()
    try { void act('save', parseServiceProfile({ package: servicePackage, setup_fee: Number(setupFee.replace(',', '.')), support_monthly_fee: Number(supportFee.replace(',', '.')), notes })) }
    catch (e) { setError(e instanceof Error ? e.message : 'Revise o serviço.') }
  }
  const ready = data && data.checklist.products > 0 && data.checklist.checkout_enabled && data.checklist.payment_configured && data.checklist.access_active
  return <main className="page" style={{ maxWidth: 720 }}><h1 className="mb-16">Implantação e suporte</h1>
    {error && <p role="alert" className="error-msg">{error}</p>}{message && <p role="status" className="card mb-16">{message}</p>}
    {!data && !error && <p role="status">Carregando atendimento...</p>}
    {data && <>
      <section className="card mb-16"><h2 className="mb-8">Entrega da loja</h2><p>Proprietário: {data.email}</p><p>Status: {data.profile.status === 'delivered' ? 'Entregue' : 'Em preparação'} · Conta {data.account_activated ? 'ativada' : data.profile.invited_at ? 'aguardando ativação' : 'aguardando convite'}</p>
        <ul className="service-checklist"><li>{data.checklist.products > 0 ? '✓' : '○'} Produtos cadastrados: {data.checklist.products}</li><li>{data.checklist.checkout_enabled ? '✓' : '○'} Pedidos online habilitados</li><li>{data.checklist.payment_configured ? '✓' : '○'} Forma de pagamento configurada</li><li>{data.checklist.access_active ? '✓' : '○'} Acesso ao sistema ativo</li></ul>
        <p className="text-muted mb-16">Confira também aparência, horários e entrega nas abas acima. Ao enviar o acesso, o lojista recebe um convite para definir a senha. Para contas já ativadas, recebe um link para redefini-la.</p>
        <button className="primary" disabled={busy || (data.profile.status !== 'delivered' && !ready)} onClick={() => act(data.profile.status === 'delivered' ? 'invite' : 'deliver')}>{busy ? 'Processando...' : data.profile.status === 'delivered' ? 'Reenviar acesso ao lojista' : 'Enviar convite e entregar loja'}</button>
        {data.profile.invited_at && <p className="text-muted" style={{ marginTop: 12 }}>Último envio: {new Date(data.profile.invited_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>}
      </section>
      <form className="card" onSubmit={save}><h2 className="mb-16">Serviço contratado</h2><fieldset disabled={busy} style={{ border: 0, minWidth: 0 }}>
        <div className="field"><label htmlFor="service-package">Pacote</label><select id="service-package" value={servicePackage} onChange={e => setPackage(e.target.value)}><option value="setup">Implantação da loja</option><option value="setup_support">Implantação + suporte contínuo</option></select></div>
        <div className="field"><label htmlFor="service-setup">Implantação (R$)</label><input id="service-setup" inputMode="decimal" value={setupFee} onChange={e => setSetupFee(e.target.value)} required /></div>
        {servicePackage === 'setup_support' && <div className="field"><label htmlFor="service-support">Suporte mensal (R$)</label><input id="service-support" inputMode="decimal" value={supportFee} onChange={e => setSupportFee(e.target.value)} required /></div>}
        <div className="field"><label htmlFor="service-notes">Observações do atendimento</label><textarea id="service-notes" value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} rows={4} /></div>
        <p className="text-muted mb-16">Registro comercial do seu serviço. Combine a cobrança com o cliente separadamente da mensalidade do sistema.</p>
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar serviço'}</button>
      </fieldset></form>
    </>}
  </main>
}
