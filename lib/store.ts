import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasOperationalAccess } from '@/lib/accessPolicy'
import type { DeliverySettings } from '@/lib/delivery'
import type { BusinessHours } from '@/lib/hours'

export interface Store {
  id: string
  owner_id: string
  name: string
  slug: string | null
  whatsapp: string | null
  notify_email: string | null
  mp_access_token_enc: string | null
  plan: string
  pro_until: string | null
  suspended: boolean
  segment: string
  logo_url: string | null
  cover_url: string | null
  accent_color: string | null
  selfservice_enabled: boolean
  pay_on_delivery_enabled: boolean
  open_amount_enabled: boolean
  open_amount_label: string | null
  delivery_settings?: DeliverySettings | null
  business_hours?: BusinessHours | null
  created_at: string
}

export { SEGMENTS } from '@/lib/segments'

// Modelo de assinatura: preço fixo e período de teste.
export const TRIAL_DAYS = 60
export const MONTHLY_PRICE_BRL = 29.9

// Fim do período de teste a partir de uma data (padrão: agora).
export function trialEndISO(from: Date = new Date()): string {
  const d = new Date(from)
  d.setDate(d.getDate() + TRIAL_DAYS)
  return d.toISOString()
}

// Acesso ativo = plano pro e (sem data de expiração OU ainda dentro do prazo).
// No modelo de assinatura, isto representa "acesso liberado" (trial ou pago em dia).
export function isStorePro(store: { plan: string; pro_until?: string | null }): boolean {
  if (store.plan !== 'pro') return false
  if (!store.pro_until) return true
  return new Date(store.pro_until) > new Date()
}

// Acesso liberado = não suspenso e dentro do prazo (trial ou assinatura ativa).
export function hasAccess(store: { plan: string; pro_until?: string | null; suspended?: boolean }): boolean {
  return hasOperationalAccess(store)
}

// Loja do usuário logado (via sessão + RLS).
export async function getCurrentStore(): Promise<Store | null> {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', user.id)
    .maybeSingle()
  return (data as Store) ?? null
}

// Loja por id (service_role) — usado no webhook, sem sessão.
export async function getStoreById(id: string): Promise<Store | null> {
  const { data } = await supabaseAdmin()
    .from('stores')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  return (data as Store) ?? null
}

export const FREE_MONTHLY_LIMIT = 10

// Conta pedidos da loja no mês corrente (para o limite do plano Free).
export async function countOrdersThisMonth(storeId: string): Promise<number> {
  const start = new Date()
  start.setDate(1)
  start.setHours(0, 0, 0, 0)
  const { count } = await supabaseAdmin()
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('store_id', storeId)
    .gte('created_at', start.toISOString())
  return count ?? 0
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'loja'
}

// Gera um slug único para a loja (anexa sufixo se já existir).
export async function uniqueSlug(base: string): Promise<string> {
  const db = supabaseAdmin()
  const slug = slugify(base)
  const { data } = await db.from('stores').select('id').eq('slug', slug).maybeSingle()
  if (!data) return slug
  return `${slug}-${Math.random().toString(36).slice(2, 6)}`
}
