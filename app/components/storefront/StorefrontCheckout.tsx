'use client'
import { useEffect, useRef, useState } from 'react'
import { defaultDeliverySettings, quoteDelivery, formatPostalDeliveryAddress } from '@/lib/delivery'
import { normalizeCep, type PostalDeliveryInput } from '@/lib/postalCode'
import PostalDeliveryFields, { postalInputSignature, type PostalQuote } from './PostalDeliveryFields'
import { calculateOrderAmounts } from '@/lib/orderAmounts'
import { BackButton } from '@/app/components/BackNavigation'
import type { VitrineStore } from './types'
import Overlay from './StorefrontOverlay'
import styles from './StorefrontCheckout.module.css'

interface CartLine { id: string; name: string; unit_price: number; quantity: number; available_quantity?: number }
type Field = 'name' | 'address' | 'zone' | 'change' | 'cep' | 'number' | 'street' | 'distance'
const fieldIds: Record<Field, string> = { name: 'checkout-name', address: 'checkout-address', zone: 'checkout-zone', change: 'checkout-change', cep: 'checkout-cep', number: 'checkout-number', street: 'checkout-street', distance: 'checkout-distance' }
const stepTitles = ['Seu carrinho', 'Como receber seu pedido', 'Revise e confirme']
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function StorefrontCheckout({ open, slug, items, total, store, onClose, onDone, onChanged, onSetQty }: {
  open: boolean; slug: string; items: CartLine[]; total: number; store: VitrineStore
  onClose: () => void; onDone: (id: string) => void; onChanged: () => Promise<void>; onSetQty: (id: string, qty: number) => void
}) {
  // Este componente permanece montado ao fechar: os dados só vivem durante a visita.
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const canOnline = !!store.can_pay_online, canDelivery = !!store.pay_on_delivery
  const [selectedPayMode, setPayMode] = useState<'online' | 'on_delivery'>(canOnline ? 'online' : 'on_delivery')
  const payMode = canOnline && (selectedPayMode === 'online' || !canDelivery) ? 'online' : 'on_delivery'
  const [payMethod, setPayMethod] = useState<'pix' | 'cartao' | 'dinheiro'>('pix')
  const [changeFor, setChangeFor] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Partial<Record<Field, string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [zoneId, setZoneId] = useState('')
  const [postal, setPostal] = useState<PostalDeliveryInput>({ cep: '', number: '', complement: '', street: '' })
  const [postalQuote, setPostalQuote] = useState<PostalQuote | null>(null)
  const [couponCode, setCouponCode] = useState('')
  const [couponQuote, setCouponQuote] = useState<{ code: string; discount: number; signature: string } | null>(null)
  const [couponError, setCouponError] = useState('')
  const [applying, setApplying] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null), errorBox = useRef<HTMLDivElement>(null)
  const sending = useRef(false)
  const busy = submitting || applying
  const cartSignature = JSON.stringify(items.map(i => [i.id, i.quantity, i.unit_price]))
  const coupon = couponQuote?.signature === cartSignature && couponQuote.code === couponCode.trim().toUpperCase() ? couponQuote : null
  const settings = store.delivery_settings || defaultDeliverySettings()
  const postalMode = settings.enabled && !!settings.lookup_by_cep
  const verifiedPostal = postalQuote?.address.cep === normalizeCep(postal.cep) && postalQuote?.signature === JSON.stringify(settings) ? postalQuote : null
  const zone = settings.zones.find(z => z.id === (postalMode && !verifiedPostal ? '' : zoneId))
  const distanceQuote = verifiedPostal?.inputSignature === postalInputSignature(postal) ? verifiedPostal?.distance : undefined
  const visiblePostal = verifiedPostal && verifiedPostal.distance && !distanceQuote ? { ...verifiedPostal, distance: undefined, requires_distance: true } : verifiedPostal
  let deliveryAddress = address
    if (postalMode) { try { deliveryAddress = verifiedPostal && (zone || distanceQuote) ? formatPostalDeliveryAddress(verifiedPostal.address, postal, zone?.name || 'Bairro não identificado pelo CEP') : '' } catch { deliveryAddress = '' } }
  const fee = fulfillment === 'delivery' && settings.enabled ? zone?.fee ?? distanceQuote?.fee ?? 0 : 0
  const grandTotal = items.length ? calculateOrderAmounts(items, coupon?.discount ?? 0, fee).total : 0
  const partialTotal = fulfillment === 'delivery' && settings.enabled && !zone && !distanceQuote
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)

  useEffect(() => { if (open) heading.current?.focus() }, [open, step])

  function clearField(field: Field) { setFields(previous => ({ ...previous, [field]: undefined })); setError('') }
  function fieldError(field: Field) { return fields[field] ? <p id={`${fieldIds[field]}-error`} className={styles.fieldError} role="alert">{fields[field]}</p> : null }
  function failFields(nextStep: number, errors: Partial<Record<Field, string>>) {
    setStep(nextStep); setFields(errors)
    const first = Object.keys(errors)[0] as Field
    requestAnimationFrame(() => document.getElementById(fieldIds[first])?.focus())
    return false
  }
  function report(message: string) { setError(message); requestAnimationFrame(() => errorBox.current?.focus()) }
  function checkCoupon() {
    if (!couponCode.trim() || coupon) return true
    setStep(0); setCouponError('Aplique o cupom ao carrinho atual ou remova o código para continuar.')
    requestAnimationFrame(() => document.getElementById('checkout-coupon')?.focus())
    return false
  }
  function checkDetails() {
    const errors: Partial<Record<Field, string>> = {}
    if (!name.trim()) errors.name = 'Informe seu nome para identificar o pedido.'
    if (fulfillment === 'delivery' && postalMode) {
      if (!verifiedPostal) errors.cep = 'Consulte o CEP para conferir o endereço e a taxa de entrega.'
      else {
        if (!verifiedPostal.address.street && !postal.street.trim()) errors.street = 'Informe a rua do endereço.'
        if (!postal.number.trim()) errors.number = 'Informe o número do endereço (ou s/n).'
      }
    }
    if (!errors.cep) {
      try { quoteDelivery(settings, fulfillment, zone?.id, total, distanceQuote) }
      catch (e) { errors[settings.distance?.enabled && !zone ? 'distance' : 'zone'] = e instanceof Error ? e.message : 'Revise a área de entrega.' }
    }
    if (fulfillment === 'delivery' && !postalMode && !address.trim()) errors.address = 'Informe rua, número e complemento, se houver.'
    return Object.keys(errors).length ? failFields(1, errors) : true
  }
  async function applyCoupon() {
    if (busy) return
    setApplying(true); setCouponError(''); setCouponQuote(null)
    try {
      const res = await fetch('/api/public/coupon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, code: couponCode, items: items.map(i => ({ id: i.id, quantity: i.quantity })) }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível aplicar o cupom.')
      if (Math.round(data.subtotal * 100) !== Math.round(total * 100)) { await onChanged(); return }
      setCouponCode(data.code); setCouponQuote({ code: data.code, discount: data.discount, signature: cartSignature })
    } catch (e) { setCouponError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setApplying(false) }
  }
  function advance() {
    if (busy || !items.length) return
    setError('')
    if (step === 0 && checkCoupon()) setStep(1)
    else if (step === 1 && checkDetails()) setStep(2)
  }
  async function submit() {
    if (sending.current || busy || !items.length || store.is_open === false) return
    if (!checkCoupon() || !checkDetails()) return
    if (grandTotal <= 0) { report('O total após o desconto deve ser maior que zero.'); return }
    if (!canOnline && !canDelivery) { report('A loja não tem uma forma de pagamento disponível.'); return }
    const change = changeFor.trim() ? Number(changeFor.replace(',', '.')) : null
    if (payMode === 'on_delivery' && payMethod === 'dinheiro' && change !== null && (!Number.isFinite(change) || change < grandTotal)) {
      failFields(2, { change: 'Informe um valor para troco igual ou maior que o total.' }); return
    }
    sending.current = true; setSubmitting(true); setError('')
    try {
      const res = await fetch('/api/public/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, customer_name: name, customer_contact: contact, items: items.map(i => ({ id: i.id, quantity: i.quantity })), fulfillment, delivery_zone_id: fulfillment === 'delivery' ? zoneId : null, ...(fulfillment === 'delivery' && postalMode ? { delivery_address: postal } : {}), expected_total: grandTotal, coupon_code: coupon?.code, address: fulfillment === 'delivery' ? deliveryAddress : null, notes, pay_on_delivery: payMode === 'on_delivery', pay_method: payMode === 'on_delivery' ? payMethod : null, change_for: payMode === 'on_delivery' && payMethod === 'dinheiro' ? change : null }),
      })
      const data = await res.json()
      if (res.status === 409) { setCouponQuote(null); setPostalQuote(null); await onChanged(); setStep(0); report(data.error || 'O catálogo foi atualizado. Revise os itens e o total antes de enviar novamente.'); return }
      if (res.ok && data.id) onDone(data.id)
      else {
        if (postalMode && (String(data.code || '').startsWith('CEP_') || String(data.code || '').startsWith('DELIVERY_'))) { setStep(1); setPostalQuote(null); report(data.error); return }
        if (res.status === 400 && couponCode.trim()) { setCouponQuote(null); setStep(0) }
        report(data.error || 'Não foi possível enviar o pedido.')
      }
    } catch { report('Não foi possível conectar. Seus dados foram mantidos; confira a conexão e tente novamente.') }
    finally { sending.current = false; setSubmitting(false) }
  }

  if (!open) return null
  return <Overlay title="Seu carrinho e pagamento" onClose={onClose} busy={busy} flushBottom>
    <form noValidate aria-busy={busy} onSubmit={event => { event.preventDefault(); if (step === 2) void submit(); else advance() }}>
      <div className="checkout-heading flex justify-between items-center mb-16">
        <div><p className={styles.eyebrow}>Compra sem cadastro · Etapa {step + 1} de 3</p><h2 ref={heading} tabIndex={-1} className={styles.title}>{stepTitles[step]}</h2></div>
        <BackButton disabled={busy} onClick={() => { if (step > 0) { setStep(s => s - 1); setError('') } else onClose() }} />
      </div>
      {items.length === 0 ? <div className="card"><p>Seu carrinho está vazio.</p><button type="button" className="primary" style={{ marginTop: 16 }} onClick={onClose}>Continuar comprando</button></div> : <>
        <nav aria-label="Etapas da compra"><ol className={styles.steps}>
          {['Carrinho', 'Entrega', 'Pagamento'].map((title, index) => <li key={title}><button type="button" aria-current={step === index ? 'step' : undefined} disabled={busy || index > step} onClick={() => { setStep(index); setError('') }}><span aria-hidden="true">{index < step ? '✓' : index + 1}</span>{title}</button></li>)}
        </ol></nav>
        {error && <div ref={errorBox} role="alert" tabIndex={-1} className={styles.serverError}>{error}</div>}
        <fieldset disabled={busy} className={styles.fields}>
          {step === 0 && <>
            <div className="card mb-16">
              {items.map(item => <div key={item.id} className="cart-line">
                <div><strong>{item.name}</strong><div className="text-muted">{money(item.unit_price)} cada · {money(item.quantity * item.unit_price)}</div></div>
                <div className="flex items-center gap-8">
                  <button type="button" className="secondary" aria-label={`Diminuir ${item.name} no carrinho`} onClick={() => onSetQty(item.id, item.quantity - 1)}>−</button>
                  <span aria-label={`Quantidade de ${item.name} no carrinho`}>{item.quantity}</span>
                  <button type="button" className="secondary" aria-label={`Aumentar ${item.name} no carrinho`} disabled={item.quantity >= Math.min(999, item.available_quantity ?? 999)} onClick={() => onSetQty(item.id, item.quantity + 1)}>+</button>
                </div>
              </div>)}
              <button type="button" className={`secondary ${styles.continueShopping}`} onClick={onClose}>Continuar comprando</button>
            </div>
            <details className={`card mb-16 ${styles.coupon}`} open={!!couponCode}>
              <summary>Tem um cupom de desconto?</summary>
              <label htmlFor="checkout-coupon">Cupom de desconto</label>
              <div className="coupon-entry"><input id="checkout-coupon" value={couponCode} maxLength={32} autoCapitalize="characters" autoComplete="off" aria-invalid={!!couponError} aria-describedby={couponError ? 'checkout-coupon-error' : undefined} placeholder="Digite seu cupom" onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponQuote(null); setCouponError('') }} /><button className="secondary" type="button" disabled={!couponCode.trim()} onClick={applyCoupon}>{applying ? 'Validando...' : 'Aplicar'}</button></div>
              {couponCode && <button className="secondary" type="button" style={{ marginTop: 8 }} onClick={() => { setCouponCode(''); setCouponQuote(null); setCouponError('') }}>Remover cupom</button>}
              {couponError && <p id="checkout-coupon-error" role="alert" className={styles.fieldError}>{couponError}</p>}
              {couponQuote && !coupon && <p role="status">Carrinho alterado. Aplique o cupom novamente para revisar o desconto.</p>}
              <p className={styles.hint}>Um cupom por pedido. O desconto não inclui o frete.</p>
            </details>
            {settings.enabled && <p className={styles.notice}>Entrega nas áreas cadastradas · mínimo de {money(settings.minimum_order)} em produtos · estimativa de {settings.estimate_min}–{settings.estimate_max} min após a confirmação da loja. Confira a taxa na próxima etapa. Retirada sem frete.</p>}
          </>}
          {step === 1 && <div className="card mb-16">
            <div className="field"><label htmlFor="checkout-name">Seu nome *</label><input id="checkout-name" autoComplete="name" maxLength={120} value={name} aria-invalid={!!fields.name} aria-describedby={fields.name ? 'checkout-name-error' : undefined} onChange={e => { setName(e.target.value); clearField('name') }} placeholder="Como te chamamos" />{fieldError('name')}</div>
            <div className="field"><label htmlFor="checkout-contact">WhatsApp / contato (opcional)</label><input id="checkout-contact" type="tel" inputMode="tel" autoComplete="tel" maxLength={80} value={contact} onChange={e => setContact(e.target.value)} placeholder="DDD e número" /></div>
            <div className="field"><span id="checkout-fulfillment-label">Como receber</span><div role="group" aria-labelledby="checkout-fulfillment-label" className={styles.choices}>
              <button type="button" aria-pressed={fulfillment === 'pickup'} className={fulfillment === 'pickup' ? 'primary' : 'secondary'} onClick={() => { setFulfillment('pickup'); setFields({}) }}>Retirada</button>
              <button type="button" aria-pressed={fulfillment === 'delivery'} className={fulfillment === 'delivery' ? 'primary' : 'secondary'} onClick={() => { setFulfillment('delivery'); setFields({}) }}>Entrega</button>
            </div></div>
            {fulfillment === 'delivery' && <>
              {postalMode ? <PostalDeliveryFields slug={slug} settings={settings} value={postal} quote={visiblePostal} zoneId={zoneId} errors={fields} onChange={next => { setPostal(next); setFields({}); setError('') }} onQuote={next => { setPostalQuote(next); setFields({}); setError('') }} onZone={id => { setZoneId(id); clearField('zone') }} /> : <>
                {settings.enabled && <div className="field"><label htmlFor="checkout-zone">Bairro / área de entrega *</label><select id="checkout-zone" value={zoneId} aria-invalid={!!fields.zone} aria-describedby="checkout-delivery-info checkout-zone-error" onChange={e => { setZoneId(e.target.value); clearField('zone') }}><option value="">Escolha sua área</option>{settings.zones.map(z => <option key={z.id} value={z.id}>{z.name} — {money(z.fee)}</option>)}</select><p id="checkout-zone-error" role={fields.zone ? 'alert' : undefined} className={styles.fieldError}>{fields.zone}</p><p id="checkout-delivery-info" className={styles.hint}>Entregamos somente nas áreas listadas. Mínimo de {money(settings.minimum_order)} em produtos. Estimativa de {settings.estimate_min}–{settings.estimate_max} min após a confirmação da loja.</p></div>}
                <div className="field"><label htmlFor="checkout-address">Endereço de entrega *</label><textarea id="checkout-address" autoComplete="street-address" maxLength={500} rows={2} value={address} aria-invalid={!!fields.address} aria-describedby={fields.address ? 'checkout-address-error' : undefined} onChange={e => { setAddress(e.target.value); clearField('address') }} placeholder="Rua, número e complemento" />{fieldError('address')}</div>
              </>}
            </>}
            <div className="field"><label htmlFor="checkout-notes">Observações (opcional)</label><input id="checkout-notes" maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex.: sem cebola, referência para entrega" /></div>
          </div>}
          {step === 2 && <>
            <div className="card mb-16"><div className={styles.reviewHeading}><h3>Dados do pedido</h3><button type="button" className="secondary" onClick={() => setStep(1)}>Editar dados</button></div><p>{name}</p>{contact && <p className="text-muted">{contact}</p>}<p className={styles.hint}>{fulfillment === 'delivery' ? `Entrega${zone ? ` em ${zone.name}` : ''}: ${deliveryAddress}` : 'Retirada na loja · sem frete'}</p>{fulfillment === 'delivery' && settings.enabled && <p className={styles.hint}>Estimativa: {settings.estimate_min}–{settings.estimate_max} min após a confirmação da loja.</p>}{fulfillment === 'delivery' && distanceQuote && <p className={styles.hint}>Percurso estimado · {distanceQuote.label}</p>}{notes && <p className={styles.hint}>Observações: {notes}</p>}</div>
            <div className="card mb-16"><h3>Pagamento</h3>
              {canOnline && canDelivery ? <div className={styles.choices} role="group" aria-label="Quando pagar"><button type="button" aria-pressed={payMode === 'online'} className={payMode === 'online' ? 'primary' : 'secondary'} onClick={() => setPayMode('online')}>Pagar agora (Pix/cartão)</button><button type="button" aria-pressed={payMode === 'on_delivery'} className={payMode === 'on_delivery' ? 'primary' : 'secondary'} onClick={() => setPayMode('on_delivery')}>Pagar na {fulfillment === 'delivery' ? 'entrega' : 'retirada'}</button></div> : <p className={styles.hint}>{canOnline ? 'Pagamento online por Pix ou cartão.' : canDelivery ? `Pagamento na ${fulfillment === 'delivery' ? 'entrega' : 'retirada'}.` : 'A loja não tem uma forma de pagamento disponível.'}</p>}
              {payMode === 'on_delivery' && canDelivery && <><p className={styles.hint}>Forma de pagamento na {fulfillment === 'delivery' ? 'entrega' : 'retirada'}</p><div className={styles.choices} role="group" aria-label="Forma de pagamento">{(['pix', 'cartao', 'dinheiro'] as const).map(method => <button key={method} type="button" aria-pressed={payMethod === method} className={payMethod === method ? 'primary' : 'secondary'} onClick={() => setPayMethod(method)}>{{ pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' }[method]}</button>)}</div>{payMethod === 'dinheiro' && <div className="field" style={{ marginTop: 12 }}><label htmlFor="checkout-change">Troco para quanto? (opcional)</label><input id="checkout-change" value={changeFor} inputMode="decimal" aria-invalid={!!fields.change} aria-describedby={fields.change ? 'checkout-change-error' : undefined} onChange={e => { setChangeFor(e.target.value); clearField('change') }} placeholder="Deixe vazio se não precisa" />{fieldError('change')}</div>}</>}
            </div>
          </>}
        </fieldset>
        <div className={`card mb-16 ${styles.summary}`} aria-label="Resumo do pedido" aria-live="polite" aria-atomic="true">
          <div><span>Produtos · {itemCount} {itemCount === 1 ? 'item' : 'itens'}</span><span>{money(total)}</span></div>
          {coupon && <div><span>Cupom {coupon.code}</span><span>− {money(coupon.discount)}</span></div>}
          <div><span>{fulfillment === 'delivery' ? 'Taxa de entrega' : 'Retirada na loja'}</span><span>{fulfillment === 'delivery' ? partialTotal ? postalMode ? 'Consulte o CEP / bairro' : 'Escolha a área' : money(fee) : 'Sem frete'}</span></div>
          <div className={styles.total}><span>{partialTotal ? 'Total parcial' : step === 0 ? 'Subtotal do pedido' : 'Total'}</span><span>{money(grandTotal)}</span></div>
          {step === 0 && <p className={styles.hint}>O frete é calculado ao escolher como receber.</p>}
        </div>
        {store.is_open === false && <p role="status" className={styles.notice}>A loja está fechada. Você pode revisar o carrinho e pedir quando ela abrir.</p>}
        {grandTotal <= 0 && <p role="alert">O total após o desconto deve ser maior que zero.</p>}
        <div className={styles.footer}>
          <div className={styles.footerTotal}><span>{step === 0 || partialTotal ? 'Total parcial' : 'Total do pedido'}</span><strong>{money(grandTotal)}</strong></div>
          <button type="submit" className="primary" disabled={busy || (step === 2 && (grandTotal <= 0 || store.is_open === false || (!canOnline && !canDelivery)))}>{submitting ? 'Enviando...' : step === 0 ? 'Continuar para entrega' : step === 1 ? 'Continuar para pagamento' : payMode === 'online' ? `Pagar ${money(grandTotal)}` : 'Enviar pedido'}</button>
        </div>
      </>}
    </form>
  </Overlay>
}
