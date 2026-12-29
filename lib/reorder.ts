export interface SavedCartItem { id: string; quantity: number; unit_price?: number }
interface CurrentProduct { id: string; name: string; price: number; sold_out?: boolean; available_quantity?: number }

export function parseSavedCart(raw: string | null): SavedCartItem[] {
  try {
    const value = JSON.parse(raw || 'null')
    // Aceita o histórico antigo (array) e gravações versionadas com preço.
    const items: unknown = Array.isArray(value) ? value : value?.version === 2 ? value.items : null
    if (!Array.isArray(items)) return []
    const seen = new Set<string>()
    return items.slice(0, 100).flatMap(item => {
      if (!item || typeof item.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.id) || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) return []
      seen.add(item.id)
      return [{ id: item.id, quantity: item.quantity, ...(Number.isFinite(item.unit_price) && item.unit_price >= 0 ? { unit_price: Number(item.unit_price) } : {}) }]
    })
  } catch { return [] }
}

export function rebuildCart(saved: SavedCartItem[], products: CurrentProduct[]) {
  const catalog = new Map(products.map(p => [p.id, p]))
  const cart: Record<string, number> = {}, unavailable: string[] = [], priceChanged: string[] = []
  for (const item of saved) {
    const product = catalog.get(item.id)
    if (!product || product.sold_out || product.available_quantity === 0 || !Number.isFinite(Number(product.price)) || Number(product.price) < 0) {
      unavailable.push(product?.name || 'Produto removido')
      continue
    }
    cart[item.id] = Math.min(item.quantity, product.available_quantity ?? item.quantity)
    if (cart[item.id] < item.quantity) unavailable.push(`${product.name} (quantidade reduzida ao saldo disponível)`)
    if (item.unit_price !== undefined && Math.round(item.unit_price * 100) !== Math.round(Number(product.price) * 100)) priceChanged.push(product.name)
  }
  return { cart, unavailable, priceChanged }
}
