import { NextRequest, NextResponse } from 'next/server'
import {
  getPayment, getPreapproval, getAuthorizedPayment,
  extendAccess, setSubscriptionId, storeIdBySubscription, verifyWebhookSignature,
} from '@/lib/billing'
import { logSubEvent } from '@/lib/subscription'
import { MONTHLY_PRICE_BRL } from '@/lib/store'

export const dynamic = 'force-dynamic'

// Webhook da cobrança da plataforma (mensalidade dos lojistas).
// Trata: payment (avulso), subscription_preapproval (assinatura), subscription_authorized_payment (cobrança recorrente).
export async function POST(req: NextRequest) {
  const url = new URL(req.url)
  let body: any = null
  try { body = await req.json() } catch { /* MP às vezes manda só query */ }

  const type = body?.type || body?.topic || url.searchParams.get('type') || url.searchParams.get('topic')
  const dataId = body?.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id') || body?.id

  // Validação opcional da origem (só aplica se MP_WEBHOOK_SECRET estiver setado).
  const ok = verifyWebhookSignature({
    xSignature: req.headers.get('x-signature'),
    xRequestId: req.headers.get('x-request-id'),
    dataId: dataId ? String(dataId) : null,
  })
  if (!ok) return NextResponse.json({ error: 'assinatura inválida' }, { status: 401 })

  if (!type || !dataId) return NextResponse.json({ ok: true })

  try {
    if (type === 'payment') {
      const p = await getPayment(String(dataId))
      const ref: string = p?.external_reference || ''
      if (p?.status === 'approved' && ref.startsWith('sub:')) {
        const sid = ref.slice(4)
        await extendAccess(sid)
        await logSubEvent(sid, 'payment_avulso', MONTHLY_PRICE_BRL)
      }
    } else if (type === 'subscription_preapproval') {
      const pre = await getPreapproval(String(dataId))
      const storeId: string = pre?.external_reference
      if (storeId && pre?.status === 'authorized') {
        await setSubscriptionId(storeId, String(dataId))
        await extendAccess(storeId)
        await logSubEvent(storeId, 'subscribed', MONTHLY_PRICE_BRL, { preapproval: String(dataId) })
      }
    } else if (type === 'subscription_authorized_payment') {
      const ap = await getAuthorizedPayment(String(dataId))
      const preId: string | undefined = ap?.preapproval_id
      const paid = ap?.status === 'processed' && (ap?.payment?.status === 'approved' || ap?.payment?.status === undefined)
      if (preId && paid) {
        const storeId = await storeIdBySubscription(preId)
        if (storeId) {
          await extendAccess(storeId)
          await logSubEvent(storeId, 'renewed', MONTHLY_PRICE_BRL)
        }
      }
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[billing/webhook]', type, dataId, e)
    // 500 -> MP reenvia depois (bom para falhas transitórias)
    return NextResponse.json({ error: 'erro ao processar' }, { status: 500 })
  }
}

// Alguns testes do MP usam GET para validar a URL.
export async function GET() {
  return NextResponse.json({ ok: true })
}
