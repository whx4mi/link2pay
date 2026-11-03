import { supabaseServer } from '@/lib/supabase/server'

// Sessão agora vem da Supabase Auth.
export async function getUser() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// Compatibilidade com chamadas existentes.
export const getSession = getUser
