import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export interface Store {
  id: string
  owner_id: string
  name: string
  slug: string | null
  whatsapp: string | null
  notify_email: string | null
  mp_access_token_enc: string | null
  plan: string
  created_at: string
}

// Loja do usuário logado (via sessão + RLS).
export async function getCurrentStore(): Promise<Store | null> {
  const supabase = supabaseServer()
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
