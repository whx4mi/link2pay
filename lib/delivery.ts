// Regras compartilhadas: configuração do lojista e cotação no checkout.
export interface DeliveryZone { id: string; name: string; fee: number }
export interface DeliverySettings {
  enabled: boolean
  minimum_order: number
  estimate_min: number
  estimate_max: number
  zones: DeliveryZone[]
}

export function defaultDeliverySettings(): DeliverySettings {
  return { enabled: false, minimum_order: 0, estimate_min: 30, estimate_max: 60, zones: [] }
}

export class DeliveryValidationError extends Error {}

function money(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100000) {
    throw new DeliveryValidationError(`${label}: informe um valor entre R$ 0 e R$ 100.000.`)
  }
  return Math.round(value * 100) / 100
}

export function parseDeliverySettings(value: unknown): DeliverySettings {
  if (value == null) return defaultDeliverySettings()
  if (typeof value !== 'object' || Array.isArray(value)) throw new DeliveryValidationError('Configuração de entrega inválida.')
  const v = value as Record<string, unknown>
  if (typeof v.enabled !== 'boolean') throw new DeliveryValidationError('Informe se as áreas de entrega estão ativas.')
  const minimum_order = money(v.minimum_order, 'Pedido mínimo')
  const min = v.estimate_min, max = v.estimate_max
  if (typeof min !== 'number' || typeof max !== 'number' || !Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > 1440) {
    throw new DeliveryValidationError('O prazo deve ter de 1 a 1440 minutos, com máximo maior ou igual ao mínimo.')
  }
  if (!Array.isArray(v.zones) || v.zones.length > 30 || (v.enabled && !v.zones.length)) {
    throw new DeliveryValidationError('Cadastre de 1 a 30 áreas para ativar a entrega por área.')
  }
  const ids = new Set<string>(), names = new Set<string>()
  const zones = v.zones.map(raw => {
    const z = raw as Partial<DeliveryZone> | null
    const name = typeof z?.name === 'string' ? z.name.trim() : ''
    const normalizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (!z || typeof z.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(z.id) || ids.has(z.id) || !name || name.length > 60 || names.has(normalizedName)) {
      throw new DeliveryValidationError('Cada área precisa de um nome único de até 60 caracteres.')
    }
    ids.add(z.id); names.add(normalizedName)
    return { id: z.id, name, fee: money(z.fee, 'Taxa de entrega') }
  })
  return { enabled: v.enabled, minimum_order, estimate_min: min, estimate_max: max, zones }
}

export function quoteDelivery(settings: DeliverySettings, fulfillment: 'pickup' | 'delivery' | null, zoneId: unknown, subtotal: number) {
  if (fulfillment !== 'delivery' || !settings.enabled) {
    return { fee: 0, zone: null, estimate_min: null, estimate_max: null }
  }
  const zone = settings.zones.find(z => z.id === zoneId)
  if (!zone) throw new DeliveryValidationError('Escolha uma área de entrega atendida pela loja.')
  if (Math.round(subtotal * 100) < Math.round(settings.minimum_order * 100)) {
    throw new DeliveryValidationError(`O pedido mínimo para entrega é R$ ${settings.minimum_order.toFixed(2).replace('.', ',')}, sem incluir o frete.`)
  }
  return { fee: zone.fee, zone: zone.name, estimate_min: settings.estimate_min, estimate_max: settings.estimate_max }
}
