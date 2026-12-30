import { unstable_cache } from 'next/cache'
import { DeliveryValidationError, normalizeLocation, quoteDistance, type DeliverySettings } from './delivery.ts'
import { lookupPostalCode } from './postalCodeServer.ts'
import { normalizeCep, PostalCodeError, type PostalAddress, type PostalDeliveryInput } from './postalCode.ts'

const BASE = 'https://api.openrouteservice.org'
function unavailable() { return new PostalCodeError('Não foi possível calcular a rota agora. Tente novamente ou escolha retirada.', 503, 'DELIVERY_ROUTING_UNAVAILABLE') }

async function locate(address: PostalAddress, input: PostalDeliveryInput, key: string): Promise<[number, number]> {
  const street = address.street || input.street?.trim(), number = input.number?.trim()
  if (!street || !number) throw new PostalCodeError('Informe rua e número para calcular o frete por distância.', 400, 'DELIVERY_ADDRESS_INVALID')
  const url = new URL(`${BASE}/geocode/search`)
  url.search = new URLSearchParams({ text: `${street}, ${number}, ${address.city}, ${address.state}, ${address.cep}, Brasil`, 'boundary.country': 'BRA', layers: 'address', size: '3' }).toString()
  const response = await fetch(url, { headers: { Authorization: key }, signal: AbortSignal.timeout(7000), next: { revalidate: 86400 } })
  if (!response.ok) throw unavailable()
  const data = await response.json()
  const candidates = Array.isArray(data?.features) ? data.features : []
  const feature = candidates.find((f: { geometry?: { type?: string; coordinates?: unknown[] }; properties?: Record<string, unknown> }) => {
    const p = f.properties, coordinates = f.geometry?.coordinates
    const region = typeof p?.region_a === 'string' ? p.region_a.split('-').pop()?.toUpperCase() : ''
    return f.geometry?.type === 'Point' && Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(n => typeof n === 'number' && Number.isFinite(n)) && p?.layer === 'address' && p.country_a === 'BRA' && typeof p.confidence === 'number' && p.confidence >= 0.8 && typeof p.housenumber === 'string' && normalizeLocation(p.housenumber) === normalizeLocation(number) && typeof p.street === 'string' && normalizeLocation(p.street) === normalizeLocation(street) && typeof p.locality === 'string' && normalizeLocation(p.locality) === normalizeLocation(address.city) && (region ? region === address.state : normalizeCep(p.postalcode) === address.cep) && (p.postalcode === undefined || normalizeCep(p.postalcode) === address.cep)
  })
  if (!feature) throw new PostalCodeError('Não conseguimos localizar a rua e o número com precisão. Confira o endereço ou escolha retirada.', 400, 'DELIVERY_ADDRESS_INVALID')
  const [lon, lat] = feature.geometry.coordinates as [number, number]
  if (lon < -74 || lon > -34 || lat < -34 || lat > 6) throw unavailable()
  return [lon, lat]
}

const routeMeters = unstable_cache(async (origin: [number, number], end: [number, number]) => {
  const response = await fetch(`${BASE}/v2/directions/driving-car/json`, { method: 'POST', headers: { Authorization: process.env.OPENROUTESERVICE_API_KEY || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ coordinates: [origin, end], instructions: false, geometry: false, radiuses: [100,100] }), signal: AbortSignal.timeout(10000), cache: 'no-store' })
  if (!response.ok) throw unavailable()
  const data = await response.json(), meters = data?.routes?.[0]?.summary?.distance
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) throw unavailable()
  return meters
}, ['delivery-road-meters-v1'], { revalidate: 600 })

export async function calculateRoadDelivery(settings: DeliverySettings, destination: PostalAddress, input: PostalDeliveryInput) {
  const distance = settings.distance
  if (!distance?.enabled || !distance.store_address) throw unavailable()
  const key = process.env.OPENROUTESERVICE_API_KEY
  if (!key) throw new PostalCodeError('O cálculo por distância ainda não está disponível nesta loja. Escolha retirada ou fale com a loja.', 503, 'DELIVERY_ROUTING_UNAVAILABLE')
  try {
    const source = await lookupPostalCode(distance.store_address.cep)
    if (normalizeLocation(source.city) !== normalizeLocation(settings.city || '') || source.state !== settings.state || (source.street && normalizeLocation(source.street) !== normalizeLocation(distance.store_address.street))) throw new PostalCodeError('O endereço da loja precisa ser revisado. Escolha retirada ou fale com a loja.', 503, 'DELIVERY_ROUTING_UNAVAILABLE')
    const originInput = { ...distance.store_address }
    const origin = await locate(source, originInput, key), end = await locate(destination, input, key)
    return quoteDistance(distance, await routeMeters(origin, end))
  } catch (error) {
    if (error instanceof PostalCodeError || error instanceof DeliveryValidationError) throw error
    // Não registrar URL/endereço, chave ou corpo do provedor.
    throw unavailable()
  }
}
