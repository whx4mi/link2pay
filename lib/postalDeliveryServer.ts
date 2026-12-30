import { normalizeLocation, resolvePostalZone, type DeliverySettings, type DistanceDeliveryQuote, type DeliveryZone } from './delivery.ts'
import { calculateRoadDelivery } from './distanceDeliveryServer.ts'
import type { PostalAddress, PostalDeliveryInput } from './postalCode.ts'

export async function resolvePostalDelivery(settings: DeliverySettings, address: PostalAddress, input?: PostalDeliveryInput, selectedZone?: unknown): Promise<{ zone: DeliveryZone | null; distance?: DistanceDeliveryQuote; requires_distance: boolean; requires_neighborhood: boolean }> {
  const sameCity = normalizeLocation(address.city) === normalizeLocation(settings.city || '') && address.state === settings.state
  const known = sameCity && address.neighborhood ? settings.zones.find(z => (z.neighborhoods?.length ? z.neighborhoods : [z.name]).some(n => normalizeLocation(n) === normalizeLocation(address.neighborhood))) : null
  if (known) return { zone: known, requires_distance: false, requires_neighborhood: false }
  if (!settings.distance?.enabled && !address.neighborhood && sameCity && selectedZone) {
    const zone = resolvePostalZone(settings, address, selectedZone)
    if (zone) return { zone, requires_distance: false, requires_neighborhood: true }
  }
  if (settings.distance?.enabled) {
    if (!input?.number?.trim() || !(address.street || input.street?.trim())) return { zone: null, requires_distance: true, requires_neighborhood: false }
    return { zone: null, distance: await calculateRoadDelivery(settings, address, input), requires_distance: false, requires_neighborhood: false }
  }
  const zone = resolvePostalZone(settings, address)
  return { zone, requires_distance: false, requires_neighborhood: !address.neighborhood }
}
