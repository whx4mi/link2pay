'use client'
import { BRAZIL_STATES, type DeliverySettings } from '@/lib/delivery'

export default function DeliverySettingsEditor({ value, onChange, distanceAvailable = false }: { value: DeliverySettings; onChange: (value: DeliverySettings) => void; distanceAvailable?: boolean }) {
  const distance = value.distance || { enabled: false, price_per_km: 2, minimum_fee: 0, max_km: 15 }
  const origin = distance.store_address || { cep: '', street: '', number: '', complement: '' }
  function patchDistance(patch: Partial<typeof distance>) { onChange({ ...value, ...(patch.enabled ? { lookup_by_cep: true } : {}), distance: { ...distance, ...patch } }) }
  function patchZone(id: string, patch: { name?: string; fee?: number; neighborhoods?: string[] }) {
    onChange({ ...value, zones: value.zones.map(z => z.id === id ? { ...z, ...patch } : z) })
  }
  return (
    <section className="card mb-16" aria-labelledby="delivery-settings-title">
      <h2 id="delivery-settings-title" style={{ fontSize: 16, marginBottom: 8 }}>Áreas e taxas de entrega</h2>
      <label className="flex items-center" style={{ gap: 10, marginBottom: 12 }}>
        <input type="checkbox" checked={value.enabled} onChange={e => onChange({ ...value, enabled: e.target.checked })} style={{ width: 'auto' }} />
        Configurar taxas de entrega
      </label>
      <p className="text-muted" style={{ marginBottom: 12, fontSize: 13 }}>
        {value.enabled ? 'Defina quanto cobrar em cada bairro ou região. Retirada não tem frete nem pedido mínimo.' : 'Sem esta configuração, a entrega continua sem taxa e sem restrição de área.'}
      </p>
      {value.enabled && <>
        <label className="flex items-center" style={{ gap: 10, marginBottom: 12 }}><input type="checkbox" checked={!!value.lookup_by_cep || distance.enabled} disabled={distance.enabled} style={{ width: 'auto' }} onChange={e => onChange({ ...value, lookup_by_cep: e.target.checked })} />Identificar bairro e calcular a taxa pelo CEP</label>
        {(value.lookup_by_cep || distance.enabled) ? <>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 100px', gap: 10 }}>
            <div className="field"><label htmlFor="delivery-city">Cidade atendida *</label><input id="delivery-city" maxLength={80} value={value.city || ''} placeholder="Ex.: Toledo" onChange={e => onChange({ ...value, city: e.target.value })} /></div>
            <div className="field"><label htmlFor="delivery-state">UF *</label><select id="delivery-state" value={value.state || ''} onChange={e => onChange({ ...value, state: e.target.value })}><option value="">UF</option>{BRAZIL_STATES.map(uf => <option key={uf} value={uf}>{uf}</option>)}</select></div>
          </div>
          <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>A taxa vem do bairro identificado no CEP, dentro desta cidade. Para uma região com vários bairros, liste os nomes abaixo. CEP geral sem bairro permite escolha manual entre suas áreas; confira o endereço ao aceitar. Consulta indisponível não libera entrega sem taxa.</p>
        </> : <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>O cliente escolhe uma área no checkout. Confira se o endereço pertence à área escolhida.</p>}
        <fieldset style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 14, marginBottom: 18 }}><legend>Frete por distância</legend>
          <label className="flex items-center" style={{ gap: 10, marginBottom: 10 }}><input type="checkbox" style={{ width: 'auto' }} checked={distance.enabled} disabled={!distanceAvailable && !distance.enabled} onChange={e => patchDistance({ enabled: e.target.checked })} />Cobrar por km quando não houver taxa para o bairro</label>
          <p className="text-muted" style={{ fontSize: 13 }}>A taxa de bairro tem prioridade, inclusive quando é grátis. Nos demais endereços, cobramos pelo percurso de ida pelas ruas. O endereço da sua loja é obrigatório para ativar.</p>
          {!distanceAvailable && <p role="status" style={{ fontSize: 13, marginTop: 8 }}>O cálculo por distância aguarda ativação pela equipe. As taxas de bairro e a retirada continuam disponíveis.</p>}
          {distance.enabled && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 12 }}>
              <div className="field"><label htmlFor="delivery-km-price">Preço por km (R$) *</label><input id="delivery-km-price" type="number" min="0.01" max="100000" step="0.01" value={distance.price_per_km} onChange={e => patchDistance({ price_per_km: Number(e.target.value) })}/></div>
              <div className="field"><label htmlFor="delivery-km-minimum">Frete mínimo (R$)</label><input id="delivery-km-minimum" type="number" min="0" max="100000" step="0.01" value={distance.minimum_fee} onChange={e => patchDistance({ minimum_fee: Number(e.target.value) })}/></div>
              <div className="field"><label htmlFor="delivery-km-max">Distância máxima (km) *</label><input id="delivery-km-max" type="number" min="1" max="500" step="0.1" value={distance.max_km} onChange={e => patchDistance({ max_km: Number(e.target.value) })}/></div>
            </div>
            <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>Ex.: 3,5 km × R$ 2,00/km = R$ 7,00. Frações de km são proporcionais; o valor é arredondado para cima ao centavo. O frete mínimo se aplica quando for maior.</p>
            <h3 style={{ fontSize: 14, marginBottom: 10 }}>Endereço da sua loja (origem das entregas)</h3>
            <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>Use a cidade e a UF informadas acima. Este cadastro de origem fica na sua conta.</p>
            <div className="field"><label htmlFor="delivery-origin-cep">CEP da loja *</label><input id="delivery-origin-cep" inputMode="numeric" maxLength={9} value={origin.cep} placeholder="00000-000" onChange={e => patchDistance({ store_address: { ...origin, cep: e.target.value } })}/></div>
            <div className="field"><label htmlFor="delivery-origin-street">Rua da loja *</label><input id="delivery-origin-street" maxLength={120} value={origin.street} onChange={e => patchDistance({ store_address: { ...origin, street: e.target.value } })}/></div>
            <div className="field"><label htmlFor="delivery-origin-number">Número da loja *</label><input id="delivery-origin-number" maxLength={20} value={origin.number} onChange={e => patchDistance({ store_address: { ...origin, number: e.target.value } })}/></div>
            <div className="field"><label htmlFor="delivery-origin-complement">Complemento da loja</label><input id="delivery-origin-complement" maxLength={80} value={origin.complement} onChange={e => patchDistance({ store_address: { ...origin, complement: e.target.value } })}/></div>
          </>}
        </fieldset>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          <div className="field"><label htmlFor="delivery-minimum">Pedido mínimo (R$)</label><input id="delivery-minimum" type="number" min="0" max="100000" step="0.01" value={value.minimum_order} onChange={e => onChange({ ...value, minimum_order: Number(e.target.value) })} /></div>
          <div className="field"><label htmlFor="delivery-estimate-min">Prazo mínimo (min)</label><input id="delivery-estimate-min" type="number" min="1" max="1440" value={value.estimate_min} onChange={e => onChange({ ...value, estimate_min: Number(e.target.value) })} /></div>
          <div className="field"><label htmlFor="delivery-estimate-max">Prazo máximo (min)</label><input id="delivery-estimate-max" type="number" min="1" max="1440" value={value.estimate_max} onChange={e => onChange({ ...value, estimate_max: Number(e.target.value) })} /></div>
        </div>
        <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>O mínimo considera somente os produtos. O prazo é uma estimativa a partir da confirmação pela loja.</p>
        {value.zones.map((zone, index) => <fieldset key={zone.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, marginBottom: 10 }}>
          <legend style={{ padding: '0 6px' }}>Área {index + 1}</legend>
          <div className="field"><label htmlFor={`zone-name-${zone.id}`}>Bairro / área</label><input id={`zone-name-${zone.id}`} value={zone.name} maxLength={60} placeholder="Ex.: Centro — Cidade/UF" onChange={e => patchZone(zone.id, { name: e.target.value })} /></div>
          {value.lookup_by_cep && <div className="field"><label htmlFor={`zone-neighborhoods-${zone.id}`}>Bairros desta região (um por linha)</label><textarea id={`zone-neighborhoods-${zone.id}`} rows={3} maxLength={2430} value={zone.neighborhoods?.join('\n') || ''} placeholder="Ex.: Centro\nJardim América" onChange={e => patchZone(zone.id, { neighborhoods: e.target.value.split('\n') })} /><p className="text-muted" style={{ fontSize: 12 }}>Se deixar vazio, usaremos o nome da área como bairro. Use os nomes da consulta de CEP; acentos e maiúsculas não fazem diferença.</p></div>}
          <div className="field"><label htmlFor={`zone-fee-${zone.id}`}>Taxa (R$)</label><input id={`zone-fee-${zone.id}`} type="number" min="0" max="100000" step="0.01" value={zone.fee} onChange={e => patchZone(zone.id, { fee: Number(e.target.value) })} /></div>
          <button type="button" className="secondary" aria-label={`Remover área ${zone.name || index + 1}`} onClick={() => onChange({ ...value, zones: value.zones.filter(z => z.id !== zone.id) })}>Remover área</button>
        </fieldset>)}
        <button type="button" className="secondary" disabled={value.zones.length >= 30} onClick={() => onChange({ ...value, zones: [...value.zones, { id: crypto.randomUUID(), name: '', fee: 0 }] })}>+ Adicionar área</button>
      </>}
    </section>
  )
}
