export interface StoreEntitlement {
  plan: string
  pro_until?: string | null
  suspended?: boolean
}

export interface AdminStatusRow {
  active: boolean
}

// Política pura e compartilhada pelas rotas: uma conta operacional precisa estar
// ativa, não suspensa e dentro do período contratado.
export function hasOperationalAccess(store: StoreEntitlement, now: Date = new Date()): boolean {
  if (store.suspended || store.plan !== 'pro') return false
  if (!store.pro_until) return true
  return new Date(store.pro_until).getTime() > now.getTime()
}

// ADMIN_EMAILS existe somente para criar o primeiro administrador. Uma linha
// persistida sempre vence o fallback, inclusive quando ela representa revogação.
export function isAdminAuthorized(
  row: AdminStatusRow | null | undefined,
  email: string | null | undefined,
  bootstrapEmails: string[]
): boolean {
  if (row === undefined) return false
  if (row) return row.active
  return !!email && bootstrapEmails.includes(email.toLowerCase())
}
