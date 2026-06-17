import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { Order } from '@/types'

let _client: SupabaseClient | null = null

function db(): SupabaseClient {
  if (_client) return _client
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios')
  }
  _client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  })
  return _client
}

const TABLE = 'orders'

export async function getOrders(): Promise<Order[]> {
  const { data, error } = await db()
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Order[]
}

export async function getOrder(id: string): Promise<Order | undefined> {
  const { data, error } = await db().from(TABLE).select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return (data ?? undefined) as Order | undefined
}

export async function getOrderByPreferenceId(
  preferenceId: string
): Promise<Order | undefined> {
  const { data, error } = await db()
    .from(TABLE)
    .select('*')
    .eq('mp_preference_id', preferenceId)
    .maybeSingle()
  if (error) throw error
  return (data ?? undefined) as Order | undefined
}

export async function saveOrder(order: Order): Promise<void> {
  const { error } = await db().from(TABLE).upsert(order, { onConflict: 'id' })
  if (error) throw error
}

export async function updateOrderStatus(
  id: string,
  status: Order['status'],
  extra?: Partial<Order>
): Promise<Order | null> {
  const { data, error } = await db()
    .from(TABLE)
    .update({ status, ...extra })
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) throw error
  return (data ?? null) as Order | null
}
