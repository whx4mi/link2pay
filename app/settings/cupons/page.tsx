'use client'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import SettingsTabs from '@/app/components/SettingsTabs'
import { parseCoupon } from '@/lib/coupons'
import type { Coupon } from '@/lib/coupons'

export default function Coupons() {
  const { storeFetch } = useStoreWorkspace()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [type, setType] = useState<'fixed' | 'percentage'>('percentage')
  const [value, setValue] = useState('')
  const [active, setActive] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    storeFetch('/api/coupons', { cache: 'no-store', signal: controller.signal }).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Não foi possível carregar os cupons.')
      if (!controller.signal.aborted) { setCoupons(data.coupons); setReady(true) }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  function reset() { setEditing(null); setCode(''); setType('percentage'); setValue(''); setActive(true) }
  async function mutate(method: string, body: object) {
    setBusy(true); setError(''); setMessage('')
    try {
      const res = await storeFetch('/api/coupons', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível salvar o cupom.')
      setCoupons(current => method === 'DELETE' ? current.filter(c => c.id !== data.coupon.id) : [data.coupon, ...current.filter(c => c.id !== data.coupon.id)])
      setMessage(method === 'DELETE' ? 'Cupom excluído.' : 'Cupom salvo.')
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.'); return false }
    finally { setBusy(false) }
  }
  async function save(e: FormEvent) {
    e.preventDefault()
    let coupon
    try { coupon = parseCoupon({ code, discount_type: type, value: Number(value.replace(',', '.')), active }) }
    catch (e) { setError(e instanceof Error ? e.message : 'Revise o cupom.'); return }
    if (await mutate(editing ? 'PUT' : 'POST', { ...coupon, ...(editing ? { id: editing } : {}) })) reset()
  }

  return <main className="page" style={{ maxWidth: 720 }}>
    <h1>Cupons de desconto</h1>
    <p className="text-muted">Crie códigos para os clientes usarem no pagamento da sua vitrine.</p>
    <SettingsTabs />
    {error && <div className="error-msg" role="alert">{error}</div>}
    {message && <p role="status" className="mb-16">{message}</p>}
    {loading ? <p role="status">Carregando cupons...</p> : ready && <>
      <form className="card mb-24" onSubmit={save}>
        <h2 className="mb-16">{editing ? 'Editar cupom' : 'Novo cupom'}</h2>
        <fieldset disabled={busy} style={{ border: 0, minWidth: 0 }}>
          <div className="field"><label htmlFor="coupon-code">Código</label><input id="coupon-code" value={code} maxLength={32} required autoCapitalize="characters" onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Ex.: BEMVINDO10" /></div>
          <div className="field"><label htmlFor="coupon-type">Tipo de desconto</label><select id="coupon-type" value={type} onChange={e => setType(e.target.value as 'fixed' | 'percentage')}><option value="percentage">Porcentagem (%)</option><option value="fixed">Valor em reais (R$)</option></select></div>
          <div className="field"><label htmlFor="coupon-value">{type === 'percentage' ? 'Porcentagem (%)' : 'Desconto (R$)'}</label><input id="coupon-value" value={value} onChange={e => setValue(e.target.value)} required inputMode="decimal" placeholder={type === 'percentage' ? '10' : '5,00'} /></div>
          <div className="field"><label htmlFor="coupon-active" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><input id="coupon-active" type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} style={{ width: 'auto' }} />Cupom ativo</label></div>
          <p className="text-muted mb-16">O desconto vale para os produtos da sua loja e não inclui o frete. Um cupom por pedido. O total final deve ser maior que zero.</p>
          <div className="flex gap-8" style={{ flexWrap: 'wrap' }}><button className="primary" type="submit">{busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar cupom'}</button>{editing && <button className="secondary" type="button" onClick={reset}>Cancelar edição</button>}</div>
        </fieldset>
      </form>
      <h2 className="mb-16">Seus cupons</h2>
      {coupons.length === 0 ? <p>Nenhum cupom cadastrado.</p> : <div className="coupon-list">{coupons.map(c => <article className="card coupon-row" key={c.id}>
        <div><h3><code>{c.code}</code></h3><p>{c.discount_type === 'percentage' ? `${Number(c.value).toLocaleString('pt-BR')}%` : Number(c.value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de desconto · {c.active ? 'Ativo' : 'Desativado'}</p></div>
        <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
          <button className="secondary" disabled={busy} onClick={() => { setEditing(c.id); setCode(c.code); setType(c.discount_type); setValue(String(c.value)); setActive(c.active); setMessage(''); document.getElementById('coupon-code')?.focus() }}>Editar {c.code}</button>
          <button className="secondary" disabled={busy} onClick={async () => { if (await mutate('PUT', { ...c, active: !c.active })) { if (editing === c.id) reset() } }}>{c.active ? 'Desativar' : 'Ativar'} {c.code}</button>
          <button className="danger" disabled={busy} onClick={async () => { if (window.confirm(`Excluir o cupom ${c.code}?`)) { if (await mutate('DELETE', { id: c.id }) && editing === c.id) reset() } }}>Excluir {c.code}</button>
        </div>
      </article>)}</div>}
    </>}
  </main>
}
