'use client'
import { useEffect, useRef, useState } from 'react'
import type { DeliverySettings, DistanceDeliveryQuote } from '@/lib/delivery'
import { normalizeCep, type PostalAddress, type PostalDeliveryInput } from '@/lib/postalCode'
import styles from './StorefrontCheckout.module.css'

export const postalInputSignature = (value: PostalDeliveryInput) => JSON.stringify([normalizeCep(value.cep), value.number.trim(), value.street.trim()])
export interface PostalQuote { address: PostalAddress; zone: { id: string; name: string; fee: number } | null; distance?: DistanceDeliveryQuote; requires_distance: boolean; requires_neighborhood: boolean; signature: string; inputSignature?: string }
export default function PostalDeliveryFields({ slug, settings, value, quote, zoneId, onChange, onQuote, onZone, errors }: {
  slug: string; settings: DeliverySettings; value: PostalDeliveryInput; quote: PostalQuote | null; zoneId: string
  onChange: (value: PostalDeliveryInput) => void; onQuote: (quote: PostalQuote | null) => void; onZone: (id: string) => void
  errors: { cep?: string; number?: string; street?: string; zone?: string; distance?: string }
}) {
  const [loading, setLoading] = useState(false), [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  const signature = JSON.stringify(settings)
  useEffect(() => () => request.current?.abort(), [slug, signature])
  function changeCep(next: string) {
    request.current?.abort(); setLoading(false); setError(''); onQuote(null); onZone('')
    onChange({ ...value, cep: next, street: '' })
  }
  async function lookup(withAddress = false) {
    const cep = normalizeCep(value.cep)
    if (!cep) { setError('Informe um CEP válido com oito dígitos.'); return }
    if (withAddress && (!value.number.trim() || !(quote?.address.street || value.street.trim()))) { setError('Preencha a rua e o número para calcular a rota.'); return }
    request.current?.abort()
    const controller = new AbortController(); request.current = controller
    setLoading(true); setError(''); onQuote(withAddress && quote ? { ...quote, distance: undefined, requires_distance: true } : null); onZone('')
    try {
      const response = await fetch('/api/public/delivery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, cep, ...(withAddress ? { delivery_address: value, delivery_zone_id: zoneId } : {}) }), signal: controller.signal, cache: 'no-store' })
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok) throw new Error(data.error || 'Não foi possível consultar a entrega.')
      onQuote({ ...data, signature, inputSignature: postalInputSignature(value) }); onZone(data.zone?.id || '')
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { if (!controller.signal.aborted) setLoading(false) }
  }
  const cepError = error || errors.cep
  return <>
    <div className="field"><label htmlFor="checkout-cep">CEP de entrega *</label>
      <input id="checkout-cep" inputMode="numeric" autoComplete="postal-code" maxLength={9} placeholder="00000-000" value={value.cep} aria-invalid={!!cepError} aria-describedby="checkout-cep-info checkout-cep-error" onChange={e => changeCep(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void lookup() } }} />
      <button type="button" className="secondary" style={{ marginTop: 8 }} disabled={loading} onClick={() => lookup()}>{loading ? 'Consultando...' : quote ? 'Consultar novamente' : 'Consultar taxa de entrega'}</button>
      <p id="checkout-cep-info" className={styles.hint}>Informe o CEP para conferir o bairro e a taxa cadastrada pela loja.</p>
      {cepError && <p id="checkout-cep-error" role="alert" className={styles.fieldError}>{cepError}</p>}
    </div>
    {quote && <>
      <div role="status" className={styles.notice}>{quote.address.street && <strong>{quote.address.street}<br /></strong>}{quote.address.neighborhood ? `${quote.address.neighborhood} · ` : ''}{quote.address.city}/{quote.address.state}{quote.zone && <><br />Entrega: {quote.zone.fee.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · {quote.zone.name}</>}</div>
      {quote.requires_neighborhood && <div className="field"><label htmlFor="checkout-zone">Bairro / área de entrega *</label><select id="checkout-zone" value={zoneId} aria-invalid={!!errors.zone} aria-describedby="checkout-general-cep checkout-zone-error" onChange={e => onZone(e.target.value)}><option value="">Escolha seu bairro / área</option>{settings.zones.map(z => <option key={z.id} value={z.id}>{z.name} — {z.fee.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</option>)}</select><p id="checkout-general-cep" className={styles.hint}>Este CEP é geral e não identifica o bairro. Escolha a área do seu endereço; a loja vai conferir ao aceitar.</p></div>}
      {errors.zone && <p id="checkout-zone-error" role="alert" className={styles.fieldError}>{errors.zone}</p>}
      {!quote.address.street && <div className="field"><label htmlFor="checkout-street">Rua / logradouro *</label><input id="checkout-street" autoComplete="address-line1" maxLength={120} value={value.street} aria-invalid={!!errors.street} aria-describedby={errors.street ? 'checkout-street-error' : undefined} onChange={e => onChange({ ...value, street: e.target.value })} />{errors.street && <p id="checkout-street-error" role="alert" className={styles.fieldError}>{errors.street}</p>}</div>}
      <div className="field"><label htmlFor="checkout-number">Número (ou s/n) *</label><input id="checkout-number" maxLength={20} value={value.number} aria-invalid={!!errors.number} aria-describedby={errors.number ? 'checkout-number-error' : undefined} onChange={e => onChange({ ...value, number: e.target.value })} />{errors.number && <p id="checkout-number-error" role="alert" className={styles.fieldError}>{errors.number}</p>}</div>
      <div className="field"><label htmlFor="checkout-complement">Complemento (opcional)</label><input id="checkout-complement" autoComplete="address-line2" maxLength={80} value={value.complement} onChange={e => onChange({ ...value, complement: e.target.value })} placeholder="Apartamento, bloco ou referência" /></div>
      {(quote.requires_distance || quote.distance) && <div className="field"><p className={styles.hint}>Sem taxa cadastrada para este bairro. O frete será calculado pelo trajeto de ida pelas ruas, a partir da loja. Usamos rua e número para localizar a entrega.</p><button id="checkout-distance" type="button" className="secondary" disabled={loading} onClick={() => lookup(true)}>{loading ? 'Calculando rota...' : quote.distance ? 'Recalcular frete por km' : 'Calcular frete por km'}</button>{errors.distance && <p role="alert" className={styles.fieldError}>{errors.distance}</p>}{quote.distance && <p role="status" className={styles.notice}>Percurso estimado: {(quote.distance.distance_meters / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} km · Frete: {quote.distance.fee.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>}<p className={styles.hint}>Rotas: <a href="https://openrouteservice.org/" target="_blank" rel="noreferrer">© openrouteservice / HeiGIT</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p></div>}
    </>}
  </>
}
