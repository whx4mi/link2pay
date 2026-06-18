import { NextRequest, NextResponse } from 'next/server'
import { getCurrentStore, isStorePro } from '@/lib/store'
import { createStoreOrder } from '@/lib/checkout'

export async function POST(req: NextRequest) {
  const store = await getCurrentStore()
  if (!store) {
    return NextResponse.json({ error: 'Configure sua loja primeiro' }, { status: 401 })
  }
  if (!store.mp_access_token_enc) {
    return NextResponse.json({ error: 'Conecte sua conta Mercado Pago' }, { status: 400 })
  }
  if (store.suspended) {
    return NextResponse.json({ error: 'Conta suspensa. Fale com o suporte.' }, { status: 403 })
  }
  if (!isStorePro(store)) {
    return NextResponse.json(
      { error: 'Seu período de acesso terminou. Assine para continuar gerando links de pagamento.' },
      { status: 403 }
    )
  }

  const body = await req.json()
  const { customer_name, customer_contact, customer_email, items, discount, payment_methods, expires_hours } = body
  if (!customer_name || !items?.length) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  }

  const order = await createStoreOrder(store, {
    customer_name,
    customer_contact,
    customer_email,
    items,
    discount,
    payment_methods,
    expires_hours,
    source: 'manual',
  })

  return NextResponse.json({
    id: order.id,
    payment_link: order.payment_link,
    whatsapp_message: order.whatsapp_message,
  })
}
