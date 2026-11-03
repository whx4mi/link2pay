import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isAdminAuthorized } from '@/lib/accessPolicy'

export type AdminRole = 'owner' | 'ops' | 'suporte'

export interface AdminUser {
  id: string
  email: string | null
  role: AdminRole
}

// Hierarquia de papéis (maior número = mais poder).
const RANK: Record<AdminRole, number> = { suporte: 1, ops: 2, owner: 3 }

function bootstrapEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
}

// Retorna { id, email, role } se o usuário logado for admin da plataforma, senão null.
// Fonte da verdade: tabela platform_admins. ADMIN_EMAILS é só fallback de bootstrap
// (permite criar o 1º admin antes de existir UI de gestão de admins).
export async function getAdminUser(): Promise<AdminUser | null> {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const db = supabaseAdmin()
  const { data: row, error } = await db
    .from('platform_admins')
    .select('role, active')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) {
    console.error('[admin] falha ao consultar autorização', error)
    return null
  }

  if (row?.active) {
    return { id: user.id, email: user.email ?? null, role: row.role as AdminRole }
  }

  // Fallback somente quando ainda não existe uma linha persistida. Uma linha
  // inativa é revogação explícita e nunca pode voltar pelo ADMIN_EMAILS.
  if (isAdminAuthorized(row, user.email, bootstrapEmails())) {
    return { id: user.id, email: user.email ?? null, role: 'owner' }
  }

  return null
}

// True se o admin tem pelo menos o papel mínimo exigido.
export function hasRole(admin: AdminUser | null, min: AdminRole): boolean {
  if (!admin) return false
  return RANK[admin.role] >= RANK[min]
}
