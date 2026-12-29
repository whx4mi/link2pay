import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendPaymentReminderEmail } from '@/lib/email'
import { emitExpiredIfNew } from '@/lib/subscription'
import { hasValidBearerSecret } from '@/lib/serverSecrets'
import { Order } from '@/types'

export const dynamic = 'force-dynamic'

// Roda periodicamente (Vercel Cron). Expira pedidos vencidos e lembra links não pagos.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get('authorization')
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET não configurado' }, { status: 503 })
  }
  if (!hasValidBearerSecret(secret, auth)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }

  const db = supabaseAdmin()
  const now = Date.now()
  const { data: pending } = await db.from('orders').select('*').eq('status', 'pending')

  let expired = 0
  let reminded = 0
  const storeNames = new Map<string, string>()

  for (const o of (pending ?? []) as Order[]) {
    const created = new Date(o.created_at).getTime()
    const expiresAt = created + (o.expires_hours || 24) * 3600 * 1000

    if (now > expiresAt) {
      // Accepted COD is an active sale, not an unpaid online checkout.
      if (o.pay_on_delivery && o.fulfillment && (o.acceptance_status === 'accepted' || (o.delivery_status && o.delivery_status !== 'recebido'))) continue
      const { data, error } = await db.from('orders').update({ status: 'expired' }).eq('id', o.id).eq('status', 'pending').select('id').maybeSingle()
      if (error) return NextResponse.json({ error: 'Não foi possível expirar as reservas.' }, { status: 503 })
      if (data) expired++
      continue
    }

    const hoursLeft = (expiresAt - now) / 3600000
    const sid = o.store_id as string
    if (hoursLeft > 12 || o.reminded_at || !o.customer_email || !sid) continue

    let name: string = storeNames.get(sid) ?? ''
    if (!name) {
      const { data: s } = await db.from('stores').select('name').eq('id', sid).maybeSingle()
      name = (s?.name as string) || 'Loja'
      storeNames.set(sid, name)
    }
    try {
      await sendPaymentReminderEmail(o, name)
      await db.from('orders').update({ reminded_at: new Date().toISOString() }).eq('id', o.id)
      reminded++
    } catch (e) {
      console.error('[Cron reminder]', e)
    }
  }

  // Varredura de assinatura: registra 'expired' para lojas cujo acesso venceu
  // (uma vez por ciclo — dedupe pelo último evento).
  let accessExpired = 0
  const nowIso = new Date().toISOString()
  const { data: lapsed } = await db
    .from('stores')
    .select('id')
    .eq('plan', 'pro')
    .not('pro_until', 'is', null)
    .lt('pro_until', nowIso)
  for (const st of lapsed ?? []) {
    if (await emitExpiredIfNew(st.id as string)) accessExpired++
  }

  return NextResponse.json({ ok: true, expired, reminded, accessExpired })
}
