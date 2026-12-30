// Regras compartilhadas: configuração do lojista e cotação no checkout.
import { normalizeCep, type PostalAddress, type PostalDeliveryInput } from './postalCode.ts'

export interface DistanceDeliverySettings {
  enabled: boolean; price_per_km: number; minimum_fee: number; max_km: number
  store_address?: { cep: string; street: string; number: string; complement: string }
}
export interface DistanceDeliveryQuote { fee: number; distance_meters: number; label: string }

export interface DeliveryZone { id: string; name: string; fee: number; neighborhoods?: string[] }
export interface DeliverySettings {
  enabled: boolean
  minimum_order: number
  estimate_min: number
  estimate_max: number
  zones: DeliveryZone[]
  lookup_by_cep?: boolean
  city?: string
  state?: string
  distance?: DistanceDeliverySettings
}

export const BRAZIL_STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']
export function normalizeLocation(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ') }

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
  let distance: DistanceDeliverySettings | undefined
  if (v.distance !== undefined) {
    const d = v.distance as Record<string, unknown> | null
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.enabled !== 'boolean') throw new DeliveryValidationError('Configuração de distância inválida.')
    const price_per_km = money(d.price_per_km, 'Preço por km'), minimum_fee = money(d.minimum_fee, 'Frete mínimo')
    if (typeof d.max_km !== 'number' || !Number.isFinite(d.max_km) || d.max_km < 1 || d.max_km > 500 || (d.enabled && price_per_km <= 0)) throw new DeliveryValidationError('Informe um preço por km maior que zero e uma distância máxima entre 1 e 500 km.')
    const a = d.store_address as Record<string, unknown> | undefined
    let store_address: DistanceDeliverySettings['store_address']
    if (a !== undefined) {
      if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.street !== 'string' || a.street.trim().length > 120 || typeof a.number !== 'string' || a.number.trim().length > 20 || typeof a.complement !== 'string' || a.complement.trim().length > 80) throw new DeliveryValidationError('Confira o endereço da loja: rua, número e complemento.')
      store_address = { cep: normalizeCep(a.cep) || '', street: a.street.trim(), number: a.number.trim(), complement: a.complement.trim() }
    }
    if (d.enabled && (!store_address?.cep || !store_address.street || !store_address.number)) throw new DeliveryValidationError('Para cobrar por km, cadastre obrigatoriamente o CEP, a rua e o número da loja na sua conta.')
    distance = { enabled: d.enabled, price_per_km, minimum_fee, max_km: d.max_km, ...(store_address ? { store_address } : {}) }
  }
  if (!Array.isArray(v.zones) || v.zones.length > 30 || (v.enabled && !v.zones.length && !distance?.enabled)) {
    throw new DeliveryValidationError('Cadastre de 1 a 30 áreas para ativar a entrega por área.')
  }
  if (v.lookup_by_cep !== undefined && typeof v.lookup_by_cep !== 'boolean') throw new DeliveryValidationError('Configuração de CEP inválida.')
  const lookup_by_cep = v.lookup_by_cep === true || !!distance?.enabled
  const city = typeof v.city === 'string' ? v.city.trim() : ''
  const state = typeof v.state === 'string' ? v.state.trim().toUpperCase() : ''
  if (city.length > 80 || (state && !BRAZIL_STATES.includes(state)) || (v.enabled && lookup_by_cep && (!city || !state))) throw new DeliveryValidationError('Informe a cidade e a UF atendidas para calcular a entrega pelo CEP.')
  const ids = new Set<string>(), names = new Set<string>(), neighborhoods = new Set<string>()
  const zones = v.zones.map(raw => {
    const z = raw as Partial<DeliveryZone> | null
    const name = typeof z?.name === 'string' ? z.name.trim() : ''
    const normalizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (!z || typeof z.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(z.id) || ids.has(z.id) || !name || name.length > 60 || names.has(normalizedName)) {
      throw new DeliveryValidationError('Cada área precisa de um nome único de até 60 caracteres.')
    }
    ids.add(z.id); names.add(normalizedName)
    if (z.neighborhoods !== undefined && (!Array.isArray(z.neighborhoods) || z.neighborhoods.length > 30 || z.neighborhoods.some(n => typeof n !== 'string' || n.trim().length > 80))) throw new DeliveryValidationError('Informe até 30 bairros por área, com até 80 caracteres cada.')
    const aliases = z.neighborhoods?.map(n => n.trim()).filter(Boolean)
    if (lookup_by_cep) for (const neighborhood of aliases?.length ? aliases : [name]) {
      const key = normalizeLocation(neighborhood)
      if (neighborhoods.has(key)) throw new DeliveryValidationError('Um bairro não pode pertencer a duas áreas ou aparecer repetido.')
      neighborhoods.add(key)
    }
    return { id: z.id, name, fee: money(z.fee, 'Taxa de entrega'), ...(aliases?.length ? { neighborhoods: aliases } : {}) }
  })
  return { enabled: v.enabled, minimum_order, estimate_min: min, estimate_max: max, zones, ...(lookup_by_cep || city || state ? { lookup_by_cep, city, state } : {}), ...(distance ? { distance } : {}) }
}

export function publicDeliverySettings(settings: DeliverySettings): DeliverySettings {
  if (!settings.distance) return settings
  const { store_address: _privateOrigin, ...distance } = settings.distance
  return { ...settings, distance }
}

export function quoteDistance(distance: DistanceDeliverySettings, meters: number): DistanceDeliveryQuote {
  if (!Number.isFinite(meters) || meters < 0 || meters > distance.max_km * 1000) throw new DeliveryValidationError('O endereço fica além da distância máxima atendida pela loja.')
  const distance_meters = Math.ceil(meters)
  const fee = Math.max(Math.round(distance.minimum_fee * 100), Math.ceil(distance_meters * Math.round(distance.price_per_km * 100) / 1000)) / 100
  const km = (distance_meters / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })
  return { fee, distance_meters, label: `Por distância: ${km} km · R$ ${distance.price_per_km.toFixed(2).replace('.', ',')}/km${fee === distance.minimum_fee && distance.minimum_fee > 0 ? ' · tarifa mínima' : ''}` }
}

// O bairro conhecido vem da consulta, nunca do id de área enviado pelo comprador.
// CEP geral sem bairro permite escolha explícita, dentro da cidade atendida.
export function resolvePostalZone(settings: DeliverySettings, address: PostalAddress, selectedZone?: unknown) {
  if (normalizeLocation(address.city) !== normalizeLocation(settings.city || '') || address.state !== settings.state) throw new DeliveryValidationError('Este CEP fica fora da cidade atendida pela loja. Escolha retirada ou fale com a loja.')
  if (!address.neighborhood) {
    if (selectedZone === undefined || selectedZone === null || selectedZone === '') return null
    const zone = settings.zones.find(z => z.id === selectedZone)
    if (!zone) throw new DeliveryValidationError('Escolha um dos bairros ou áreas atendidos pela loja.')
    return zone
  }
  const zone = settings.zones.find(z => (z.neighborhoods?.length ? z.neighborhoods : [z.name]).some(n => normalizeLocation(n) === normalizeLocation(address.neighborhood)))
  if (!zone) throw new DeliveryValidationError('A loja não entrega no bairro deste CEP. Escolha retirada ou fale com a loja.')
  return zone
}

export function formatPostalDeliveryAddress(address: PostalAddress, input: PostalDeliveryInput, zoneName: string) {
  const street = address.street || (typeof input.street === 'string' ? input.street.trim() : '')
  const number = typeof input.number === 'string' ? input.number.trim() : ''
  const complement = typeof input.complement === 'string' ? input.complement.trim() : ''
  if (!street || street.length > 120) throw new DeliveryValidationError('Informe a rua do endereço, com até 120 caracteres.')
  if (!number || number.length > 20) throw new DeliveryValidationError('Informe o número do endereço (ou s/n), com até 20 caracteres.')
  if (complement.length > 80) throw new DeliveryValidationError('O complemento deve ter até 80 caracteres.')
  return `${street}, ${number}${complement ? `, ${complement}` : ''} — ${address.neighborhood || zoneName} — ${address.city}/${address.state} — CEP ${address.cep.slice(0,5)}-${address.cep.slice(5)}`
}

export function quoteDelivery(settings: DeliverySettings, fulfillment: 'pickup' | 'delivery' | null, zoneId: unknown, subtotal: number, distanceQuote?: DistanceDeliveryQuote) {
  if (fulfillment !== 'delivery' || !settings.enabled) {
    return { fee: 0, zone: null, estimate_min: null, estimate_max: null }
  }
  const zone = settings.zones.find(z => z.id === zoneId)
  if (!zone && !(settings.distance?.enabled && distanceQuote)) throw new DeliveryValidationError(settings.distance?.enabled ? 'Calcule o frete para o endereço completo antes de continuar.' : 'Escolha uma área de entrega atendida pela loja.')
  if (Math.round(subtotal * 100) < Math.round(settings.minimum_order * 100)) {
    throw new DeliveryValidationError(`O pedido mínimo para entrega é R$ ${settings.minimum_order.toFixed(2).replace('.', ',')}, sem incluir o frete.`)
  }
  return { fee: zone ? zone.fee : distanceQuote!.fee, zone: zone ? zone.name : distanceQuote!.label, estimate_min: settings.estimate_min, estimate_max: settings.estimate_max }
}
