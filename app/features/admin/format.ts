import type { AdminStore } from './types'
export const money = (value: number) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const percent = (value: number | null) => value == null ? '—' : `${Math.round(value * 100)}%`
export const date = (value: string | null) => value ? new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—'
export function accessStatus(store: Pick<AdminStore, 'suspended' | 'plan' | 'pro_until'>) {
  if (store.suspended) return { key: 'suspended', label: 'Suspensa', className: 'expired' }
  if (store.plan !== 'pro' || (store.pro_until && new Date(store.pro_until) <= new Date())) return { key: 'inactive', label: 'Sem acesso', className: 'pending' }
  return { key: 'active', label: 'Acesso ativo', className: 'paid' }
}
