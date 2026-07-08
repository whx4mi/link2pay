import { supabaseAdmin } from '@/lib/supabase/admin'

export type SubEventType =
  | 'trial_started' | 'subscribed' | 'renewed' | 'payment_avulso'
  | 'expired' | 'cancelled' | 'access_granted' | 'access_revoked'
  | 'suspended' | 'unsuspended'

// Registra um evento do ciclo de assinatura da loja.
// Nunca lança: falha de log não deve derrubar a operação principal.
export async function logSubEvent(
  storeId: string,
  type: SubEventType,
  amount?: number | null,
  meta?: Record<string, unknown>
): Promise<void> {
  try {
    await supabaseAdmin().from('subscription_events').insert({
      store_id: storeId,
      type,
      amount: amount ?? null,
      meta: meta ?? null,
    })
  } catch (err) {
    console.error('[subscription] falha ao registrar', type, storeId, err)
  }
}

// Emite 'expired' apenas se o último evento da loja não for já um encerramento
// (evita reemitir a cada rodada do cron). Retorna true se emitiu.
export async function emitExpiredIfNew(storeId: string): Promise<boolean> {
  const db = supabaseAdmin()
  const { data: last } = await db
    .from('subscription_events')
    .select('type')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const closed = last && ['expired', 'cancelled', 'access_revoked'].includes(last.type)
  if (closed) return false
  await logSubEvent(storeId, 'expired')
  return true
}
