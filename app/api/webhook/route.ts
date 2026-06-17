import { NextRequest, NextResponse } from 'next/server'
import { MercadoPagoConfig, Payment } from 'mercadopago'
import { getOrder, updateOrderStatus } from '@/lib/storage'
import { sendPaymentConfirmationEmail } from '@/lib/email'

const mp = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN! })

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // MP envia topic=payment ou type=payment
    const topic = body.topic || body.type
    const resourceId = body.data?.id || body.resource?.split('/').pop()

    if (topic !== 'payment' || !resourceId) {
      return NextResponse.json({ ok: true })
    }

    const payment = await new Payment(mp).get({ id: resourceId })

    if (payment.status !== 'approved') {
      return NextResponse.json({ ok: true })
    }

    const externalRef = payment.external_reference
    if (!externalRef) return NextResponse.json({ ok: true })

    const order = await getOrder(externalRef)
    if (!order || order.status === 'paid') {
      return NextResponse.json({ ok: true })
    }

    const updated = await updateOrderStatus(externalRef, 'paid', {
      paid_at: new Date().toISOString()
    })

    if (updated) {
      await sendPaymentConfirmationEmail(updated)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[Webhook Error]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
