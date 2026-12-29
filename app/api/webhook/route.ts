import { NextRequest, NextResponse } from 'next/server'
import { MercadoPagoConfig, Payment } from 'mercadopago'
import { getOrder, updateOrderStatus } from '@/lib/storage'
import { getStoreById } from '@/lib/store'
import { decrypt } from '@/lib/crypto'
import { sendPaymentConfirmationEmail, sendCustomerReceiptEmail } from '@/lib/email'

export async function POST(req: NextRequest) {
  try {
    // Identifica a loja pela query gravada no notification_url.
    const storeId = new URL(req.url).searchParams.get('store')
    if (!storeId) return NextResponse.json({ ok: true })

    const store = await getStoreById(storeId)
    if (!store?.mp_access_token_enc) return NextResponse.json({ ok: true })

    const body = await req.json()
    const topic = body.topic || body.type
    const resourceId = body.data?.id || body.resource?.split('/').pop()
    if (topic !== 'payment' || !resourceId) {
      return NextResponse.json({ ok: true })
    }

    const mp = new MercadoPagoConfig({ accessToken: decrypt(store.mp_access_token_enc) })
    const payment = await new Payment(mp).get({ id: resourceId })
    if (payment.status !== 'approved') {
      return NextResponse.json({ ok: true })
    }

    const externalRef = payment.external_reference
    if (!externalRef) return NextResponse.json({ ok: true })

    const order = await getOrder(externalRef)
    if (!order || order.status === 'paid' || order.store_id !== storeId) {
      return NextResponse.json({ ok: true })
    }

    const updated = await updateOrderStatus(externalRef, 'paid', {
      paid_at: new Date().toISOString()
    })

    if (updated && !updated.refund_required) {
      if (store.notify_email) {
        await sendPaymentConfirmationEmail(updated, store.notify_email)
      }
      if (updated.customer_email) {
        await sendCustomerReceiptEmail(updated, store.name)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[Webhook Error]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
