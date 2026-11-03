export const MAX_PUBLIC_CHECKOUT_ITEMS = 100
export const MAX_PUBLIC_CHECKOUT_QUANTITY = 999

export interface RequestedCatalogItem {
  id: string
  quantity: number
}

export interface CatalogProduct {
  id: string
  name: string
  price: number
  active?: boolean
  sold_out?: boolean
}

export interface ResolvedCatalogItem {
  name: string
  quantity: number
  unit_price: number
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export class PublicCheckoutValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PublicCheckoutValidationError'
  }
}

export function parseRequestedCatalogItems(value: unknown): RequestedCatalogItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new PublicCheckoutValidationError('Seu carrinho está vazio.')
  }
  if (value.length > MAX_PUBLIC_CHECKOUT_ITEMS) {
    throw new PublicCheckoutValidationError('Pedido muito grande.')
  }

  const seen = new Set<string>()
  return value.map(raw => {
    const item = raw as { id?: unknown; quantity?: unknown }
    const id = typeof item?.id === 'string' ? item.id.trim() : ''
    const quantity = Math.floor(Number(item?.quantity))
    if (!UUID.test(id) || !Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_PUBLIC_CHECKOUT_QUANTITY) {
      throw new PublicCheckoutValidationError('Itens inválidos no pedido.')
    }
    if (seen.has(id)) {
      throw new PublicCheckoutValidationError('O mesmo produto foi enviado mais de uma vez.')
    }
    seen.add(id)
    return { id, quantity }
  })
}

export function resolveCatalogItems(
  requested: RequestedCatalogItem[],
  products: CatalogProduct[]
): ResolvedCatalogItem[] {
  const byId = new Map(products.map(product => [product.id, product]))
  return requested.map(item => {
    const product = byId.get(item.id)
    const price = Number(product?.price)
    if (!product || product.active === false || product.sold_out || !Number.isFinite(price) || price < 0) {
      throw new PublicCheckoutValidationError('Um produto do carrinho não está mais disponível.')
    }
    return {
      name: product.name.slice(0, 120),
      quantity: item.quantity,
      unit_price: price,
    }
  })
}
