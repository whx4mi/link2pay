import { NextRequest, NextResponse } from 'next/server'
import { MercadoPagoConfig, Preference } from 'mercadopago'
import { v4 as uuidv4 } from 'uuid'
import { saveOrder } from '@/lib/storage'
import { getCurrentStore, countOrdersThisMonth, FREE_MONTHLY_LIMIT, isStorePro } from '@/lib/store'
import { decrypt } from '@/lib/crypto'
import { Order, OrderItem } from '@/types'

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
    const used = await countOrdersThisMonth(store.id)
    if (used >= FREE_MONTHLY_LIMIT) {
      return NextResponse.json(
        { error: `Limite do plano Free (${FREE_MONTHLY_LIMIT} links/mês) atingido. Fale com a gente para liberar o Pro.` },
        { status: 403 }
      )
    }
  }

  const body = await req.json()
  const { customer_name, customer_contact, customer_email, items, discount, payment_methods, expires_hours } = body

  if (!customer_name || !items?.length) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  }

  const subtotal = items.reduce((acc: number, i: OrderItem) => acc + i.unit_price * i.quantity, 0)
  const total = Math.max(0, subtotal - (discount || 0))
  // A API de preferências do MP não tem campo de desconto; aplicamos proporcional nos itens.
  const discountFactor = subtotal > 0 ? total / subtotal : 1

  const orderId = uuidv4()
  const mp = new MercadoPagoConfig({ accessToken: decrypt(store.mp_access_token_enc) })

  const excludedMethods: string[] = []
  if (!payment_methods.includes('credit_card')) excludedMethods.push('credit_card')
  if (!payment_methods.includes('debit_card')) excludedMethods.push('debit_card')
  if (!payment_methods.includes('pix')) excludedMethods.push('bank_transfer')

  const preference = await new Preference(mp).create({
    body: {
      external_reference: orderId,
      items: items.map((i: OrderItem) => ({
        title: i.name,
        quantity: i.quantity,
        unit_price: Math.round(i.unit_price * discountFactor * 100) / 100,
        currency_id: 'BRL'
      })),
      payment_methods: {
        excluded_payment_types: excludedMethods.map(id => ({ id }))
      },
      expiration_date_to: new Date(Date.now() + (expires_hours || 24) * 3600 * 1000).toISOString(),
      back_urls: {
        success: `${process.env.NEXT_PUBLIC_URL}/p/${orderId}?status=success`,
        failure: `${process.env.NEXT_PUBLIC_URL}/p/${orderId}?status=failure`,
        pending: `${process.env.NEXT_PUBLIC_URL}/p/${orderId}?status=pending`
      },
      notification_url: `${process.env.NEXT_PUBLIC_URL}/api/webhook?store=${store.id}`
    }
  })

  const whatsappMessage = encodeURIComponent(
    `Olá ${customer_name}! 👋\n\nSeu pedido está pronto para pagamento:\n\n` +
    items.map((i: OrderItem) => `• ${i.quantity}x ${i.name}`).join('\n') +
    (discount ? `\n💰 Desconto: R$ ${discount.toFixed(2)}` : '') +
    `\n\n💳 *Total: R$ ${total.toFixed(2)}*\n\n🔗 Pague aqui:\n${preference.init_point}`
  )

  const order: Order = {
    id: orderId,
    store_id: store.id,
    customer_name,
    customer_contact,
    customer_email,
    items,
    discount,
    total,
    payment_methods,
    expires_hours: expires_hours || 24,
    mp_preference_id: preference.id,
    payment_link: preference.init_point!,
    status: 'pending',
    whatsapp_message: `https://wa.me/?text=${whatsappMessage}`,
    created_at: new Date().toISOString()
  }

  await saveOrder(order)

  return NextResponse.json({
    id: orderId,
    payment_link: preference.init_point,
    whatsapp_message: order.whatsapp_message
  })
}
