import { supabaseAdmin } from '@/lib/supabase/admin'
import type { AdminUser } from '@/lib/admin'

// Registra uma ação administrativa no log de auditoria.
// Nunca lança: falha de log não deve derrubar a ação em si.
export async function logAdmin(
  admin: AdminUser,
  action: string,
  targetStore?: string | null,
  meta?: Record<string, unknown>
): Promise<void> {
  try {
    await supabaseAdmin().from('admin_audit_log').insert({
      admin_id: admin.id,
      admin_email: admin.email,
      action,
      target_store: targetStore ?? null,
      meta: meta ?? null,
    })
  } catch (err) {
    console.error('[adminAudit] falha ao registrar', action, err)
  }
}
