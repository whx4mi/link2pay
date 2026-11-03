import { NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore } from '@/lib/store'
import { createSubscription, setSubscriptionId } from '@/lib/billing'

// Inicia a assinatura recorrente: cria a preapproval e devolve o init_point
// (onde o lojista autoriza Pix Automático ou cartão).
export async function POST() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 400 })

  try {
    const { id, init_point } = await createSubscription(store.id, store.notify_email || user.email!)
    await setSubscriptionId(store.id, id)
    return NextResponse.json({ init_point })
  } catch (e) {
    console.error('[billing/subscribe]', e)
    return NextResponse.json({ error: 'Não foi possível iniciar a assinatura. Tente novamente.' }, { status: 502 })
  }
}
