import { supabaseServer } from '@/lib/supabase/server'

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
}

// Retorna o usuário se for admin (email em ADMIN_EMAILS), senão null.
export async function getAdminUser() {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return null
  return adminEmails().includes(user.email.toLowerCase()) ? user : null
}
