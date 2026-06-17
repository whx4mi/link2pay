import { NextRequest, NextResponse } from 'next/server'
import { MercadoPagoConfig, Preference } from 'mercadopago'
import { v4 as uuidv4 } from 'uuid'
import { saveOrder } from '@/lib/storage'
import { getSession } from '@/lib/auth'
import { Order, OrderItem } from '@/types'

const mp = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN! })

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { customer_name, customer_contact, items, discount, payment_methods, expires_hours } = body

  if (!customer_name || !items?.length) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  }

  const subtotal = items.reduce((acc: number, i: OrderItem) => acc + i.unit_price * i.quantity, 0)
  const total = Math.max(0, subtotal - (discount || 0))

  const orderId = uuidv4()

  // Excluir métodos de pagamento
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
        unit_price: i.unit_price,
        currency_id: 'BRL'
      })),
      ...(discount && {
        discounts: [{ name: 'Desconto', amount: discount }]
      }),
      payment_methods: {
        excluded_payment_types: excludedMethods.map(id => ({ id }))
      },
      expiration_date_to: new Date(Date.now() + (expires_hours || 24) * 3600 * 1000).toISOString(),
      back_urls: {
        success: `${process.env.NEXT_PUBLIC_URL}/orders/${orderId}?status=success`,
        failure: `${process.env.NEXT_PUBLIC_URL}/orders/${orderId}?status=failure`,
        pending: `${process.env.NEXT_PUBLIC_URL}/orders/${orderId}?status=pending`
      },
      notification_url: `${process.env.NEXT_PUBLIC_URL}/api/webhook`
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
    customer_name,
    customer_contact,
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
