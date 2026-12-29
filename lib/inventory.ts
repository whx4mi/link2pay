export const PRESENTATIONS = [
  { value: 'unidade', label: 'Unidade' }, { value: 'lata', label: 'Lata' },
  { value: 'garrafa', label: 'Garrafa' }, { value: 'pack', label: 'Pack' },
  { value: 'fardo', label: 'Fardo' }, { value: 'caixa', label: 'Caixa' },
  { value: 'saco', label: 'Saco' },
] as const

export interface InventoryStock { id: string; name: string; on_hand: number; reserved: number; revision: number }
export interface PresentationData { presentation?: string; volume?: string | null; units_per_item?: number; sku?: string | null }
export function presentationLabel(product: PresentationData): string {
  const label = PRESENTATIONS.find(p => p.value === product.presentation)?.label
  if (!label) return ''
  return [label, (product.units_per_item ?? 1) > 1 ? `${product.units_per_item} unidades` : '', product.volume].filter(Boolean).join(' · ')
}
export class InventoryValidationError extends Error {}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const keys = ['presentation', 'volume', 'sku', 'units_per_item', 'inventory_stock_id', 'stock_enabled', 'stock_on_hand', 'stock_revision', 'stock_name']
export function hasInventoryFields(body: Record<string, unknown>) { return keys.some(key => Object.hasOwn(body, key)) }
export function parseInventoryFields(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (body.presentation !== undefined) {
    if (!PRESENTATIONS.some(p => p.value === body.presentation)) throw new InventoryValidationError('Escolha uma apresentação válida.')
    out.presentation = body.presentation
  }
  for (const [key, limit] of [['volume', 40], ['sku', 60], ['stock_name', 120]] as const) {
    if (body[key] === undefined) continue
    if (body[key] !== null && typeof body[key] !== 'string') throw new InventoryValidationError('Confira os dados da apresentação.')
    if (String(body[key] ?? '').length > limit) throw new InventoryValidationError(`O campo ${key} está muito longo.`)
    out[key] = typeof body[key] === 'string' ? body[key].trim() || null : null
  }
  for (const [key, min, max] of [['units_per_item', 1, 10000], ['stock_on_hand', 0, 100000000], ['stock_revision', 0, 2147483647]] as const) {
    if (body[key] === undefined) continue
    if (typeof body[key] !== 'number' || !Number.isInteger(body[key]) || body[key] < min || body[key] > max) throw new InventoryValidationError('Use quantidades inteiras e não negativas; a apresentação precisa conter ao menos uma unidade.')
    out[key] = body[key]
  }
  if (Object.hasOwn(body, 'inventory_stock_id')) {
    if (body.inventory_stock_id !== null && (typeof body.inventory_stock_id !== 'string' || !uuid.test(body.inventory_stock_id))) throw new InventoryValidationError('Estoque inválido.')
    out.inventory_stock_id = body.inventory_stock_id
  }
  if (body.stock_enabled !== undefined) {
    if (typeof body.stock_enabled !== 'boolean') throw new InventoryValidationError('Controle de estoque inválido.')
    out.stock_enabled = body.stock_enabled
    if (body.stock_enabled && !Object.hasOwn(body, 'inventory_stock_id')) throw new InventoryValidationError('Escolha o estoque compartilhado ou crie um novo.')
    if (!body.stock_enabled) out.inventory_stock_id = null
  }
  if (body.stock_on_hand !== undefined && body.inventory_stock_id && body.stock_revision === undefined) throw new InventoryValidationError('Recarregue o saldo antes de ajustar o estoque.')
  return out
}
