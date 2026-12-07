// Compartilhado entre formulários e API; não importar dependências de servidor aqui.
export const SEGMENTS = [
  { value: 'food', label: 'Comida / Delivery' },
  { value: 'conveniencia', label: 'Conveniência / Distribuidora' },
  { value: 'moda', label: 'Moda / Acessórios' },
  { value: 'servicos', label: 'Serviços' },
  { value: 'outros', label: 'Outros' },
] as const

export type StoreSegment = typeof SEGMENTS[number]['value']

export function isStoreSegment(value: unknown): value is StoreSegment {
  return typeof value === 'string' && SEGMENTS.some(segment => segment.value === value)
}

export function normalizeStoreSegment(value: unknown): StoreSegment {
  return isStoreSegment(value) ? value : 'outros'
}

export function segmentLabel(value: string | null | undefined): string {
  return SEGMENTS.find(segment => segment.value === value)?.label || value || '—'
}
