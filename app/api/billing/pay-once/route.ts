import { NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore } from '@/lib/store'
import { createOneTimeCheckout } from '@/lib/billing'

// Pagamento avulso de 1 mês (Pix/cartão). Devolve o init_point do Checkout Pro.
export async function POST() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 400 })

  try {
    const { init_point } = await createOneTimeCheckout(store.id, store.notify_email || user.email!)
    return NextResponse.json({ init_point })
  } catch (e) {
    console.error('[billing/pay-once]', e)
    return NextResponse.json({ error: 'Não foi possível gerar o pagamento. Tente novamente.' }, { status: 502 })
  }
}
