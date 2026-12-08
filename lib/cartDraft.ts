import { parseSavedCart, type SavedCartItem } from './reorder.ts'

export const CART_MAX_AGE = 7 * 24 * 60 * 60 * 1000
export const cartStorageKey = (slug: string) => `l2p_cart_${encodeURIComponent(slug)}`

// Apenas itens e preços de referência. Contato, endereço e cupom não são persistidos.
export function serializeCartDraft(slug: string, items: SavedCartItem[], now = Date.now()): string {
  return JSON.stringify({ version: 1, store: slug, saved_at: now, items: parseSavedCart(JSON.stringify(items)) })
}

export function readCartDraft(raw: string | null, slug: string, now = Date.now()): SavedCartItem[] {
  if (!raw || raw.length > 100_000) return []
  try {
    const value = JSON.parse(raw)
    if (value?.version !== 1 || value.store !== slug || !Number.isFinite(value.saved_at) || value.saved_at > now || now - value.saved_at >= CART_MAX_AGE) return []
    return parseSavedCart(JSON.stringify(value.items))
  } catch { return [] }
}
