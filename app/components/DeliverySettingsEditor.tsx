'use client'
import type { DeliverySettings } from '@/lib/delivery'

export default function DeliverySettingsEditor({ value, onChange }: { value: DeliverySettings; onChange: (value: DeliverySettings) => void }) {
  function patchZone(id: string, patch: { name?: string; fee?: number }) {
    onChange({ ...value, zones: value.zones.map(z => z.id === id ? { ...z, ...patch } : z) })
  }
  return (
    <section className="card mb-16" aria-labelledby="delivery-settings-title">
      <h2 id="delivery-settings-title" style={{ fontSize: 16, marginBottom: 8 }}>Áreas e taxas de entrega</h2>
      <label className="flex items-center" style={{ gap: 10, marginBottom: 12 }}>
        <input type="checkbox" checked={value.enabled} onChange={e => onChange({ ...value, enabled: e.target.checked })} style={{ width: 'auto' }} />
        Definir bairros/áreas atendidas e suas taxas
      </label>
      <p className="text-muted" style={{ marginBottom: 12, fontSize: 13 }}>
        {value.enabled ? 'O cliente escolhe uma área no checkout. Atenda somente os endereços dentro das áreas cadastradas. Retirada não tem frete nem pedido mínimo.' : 'Sem esta configuração, a entrega continua sem taxa e sem restrição de área.'}
      </p>
      {value.enabled && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          <div className="field"><label htmlFor="delivery-minimum">Pedido mínimo (R$)</label><input id="delivery-minimum" type="number" min="0" max="100000" step="0.01" value={value.minimum_order} onChange={e => onChange({ ...value, minimum_order: Number(e.target.value) })} /></div>
          <div className="field"><label htmlFor="delivery-estimate-min">Prazo mínimo (min)</label><input id="delivery-estimate-min" type="number" min="1" max="1440" value={value.estimate_min} onChange={e => onChange({ ...value, estimate_min: Number(e.target.value) })} /></div>
          <div className="field"><label htmlFor="delivery-estimate-max">Prazo máximo (min)</label><input id="delivery-estimate-max" type="number" min="1" max="1440" value={value.estimate_max} onChange={e => onChange({ ...value, estimate_max: Number(e.target.value) })} /></div>
        </div>
        <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>O mínimo considera somente os produtos. O prazo é uma estimativa a partir da confirmação pela loja.</p>
        {value.zones.map((zone, index) => <fieldset key={zone.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, marginBottom: 10 }}>
          <legend style={{ padding: '0 6px' }}>Área {index + 1}</legend>
          <div className="field"><label htmlFor={`zone-name-${zone.id}`}>Bairro / área</label><input id={`zone-name-${zone.id}`} value={zone.name} maxLength={60} placeholder="Ex.: Centro — Cidade/UF" onChange={e => patchZone(zone.id, { name: e.target.value })} /></div>
          <div className="field"><label htmlFor={`zone-fee-${zone.id}`}>Taxa (R$)</label><input id={`zone-fee-${zone.id}`} type="number" min="0" max="100000" step="0.01" value={zone.fee} onChange={e => patchZone(zone.id, { fee: Number(e.target.value) })} /></div>
          <button type="button" className="secondary" aria-label={`Remover área ${zone.name || index + 1}`} onClick={() => onChange({ ...value, zones: value.zones.filter(z => z.id !== zone.id) })}>Remover área</button>
        </fieldset>)}
        <button type="button" className="secondary" disabled={value.zones.length >= 30} onClick={() => onChange({ ...value, zones: [...value.zones, { id: crypto.randomUUID(), name: '', fee: 0 }] })}>+ Adicionar área</button>
      </>}
    </section>
  )
}
