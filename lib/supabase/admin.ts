import { createClient, SupabaseClient } from '@supabase/supabase-js'

// Cliente service_role (ignora RLS). Apenas server-side, p/ webhook e operações internas.
let _admin: SupabaseClient | null = null

export function supabaseAdmin(): SupabaseClient {
  if (_admin) return _admin
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios')
  }
  _admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  })
  return _admin
}
