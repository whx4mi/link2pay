import { createHmac } from 'crypto'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { MONTHLY_PRICE_BRL } from '@/lib/store'

// Conta Mercado Pago DA PLATAFORMA (recebe a mensalidade dos lojistas).
// Diferente do token de cada loja, que recebe as vendas dela.
const MP = 'https://api.mercadopago.com'

export function platformToken(): string {
  const t = process.env.PLATFORM_MP_ACCESS_TOKEN
  if (!t) throw new Error('PLATFORM_MP_ACCESS_TOKEN não configurado')
  return t
}

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_URL || 'https://link2pay.vercel.app'
}

async function mp(path: string, init: RequestInit = {}) {
  const res = await fetch(`${MP}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${platformToken()}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  })
  const text = await res.text()
  let json: any = null
  try { json = text ? JSON.parse(text) : null } catch { /* noop */ }
  if (!res.ok) {
    throw new Error(`MP ${path} ${res.status}: ${json?.message || text}`)
  }
  return json
}

// Cria uma assinatura recorrente (sem plano, sem cartão antecipado).
// O lojista autoriza no init_point (Pix Automático ou cartão).
export async function createSubscription(storeId: string, payerEmail: string) {
  const data = await mp('/preapproval', {
    method: 'POST',
    body: JSON.stringify({
      reason: 'Assinatura Link2Pay',
      external_reference: storeId,
      payer_email: payerEmail,
      back_url: `${baseUrl()}/assinatura`,
      notification_url: `${baseUrl()}/api/billing/webhook`,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: MONTHLY_PRICE_BRL,
        currency_id: 'BRL',
      },
      status: 'pending',
    }),
  })
  return { id: data.id as string, init_point: data.init_point as string }
}

// Pagamento avulso (1 mês) via Checkout Pro — Pix/cartão na conta da plataforma.
export async function createOneTimeCheckout(storeId: string, payerEmail: string) {
  const data = await mp('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      items: [{
        title: 'Link2Pay — acesso por 1 mês',
        quantity: 1,
        unit_price: MONTHLY_PRICE_BRL,
        currency_id: 'BRL',
      }],
      external_reference: `sub:${storeId}`,
      payer: { email: payerEmail },
      back_urls: { success: `${baseUrl()}/assinatura`, pending: `${baseUrl()}/assinatura`, failure: `${baseUrl()}/assinatura` },
      auto_return: 'approved',
      notification_url: `${baseUrl()}/api/billing/webhook`,
    }),
  })
  return { init_point: data.init_point as string }
}

// Consultas usadas pelo webhook
export const getPayment = (id: string) => mp(`/v1/payments/${id}`)
export const getPreapproval = (id: string) => mp(`/preapproval/${id}`)
export const getAuthorizedPayment = (id: string) => mp(`/authorized_payments/${id}`)

export type BillingEventType = 'subscribed' | 'renewed' | 'payment_avulso'

// Idempotência e mutações ocorrem dentro de uma única transação no banco.
// Retorna false quando o provedor repete um evento já aplicado.
export async function applyBillingWebhookEvent(input: {
  eventKey: string
  storeId: string
  eventType: BillingEventType
  subscriptionId?: string | null
  days?: number
  amount: number
  meta?: Record<string, unknown>
}): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc('apply_billing_webhook_event', {
    p_event_key: input.eventKey,
    p_store_id: input.storeId,
    p_event_type: input.eventType,
    p_subscription_id: input.subscriptionId ?? null,
    p_days: input.days ?? 31,
    p_amount: input.amount,
    p_meta: input.meta ?? {},
  })
  if (error) throw error
  return data === true
}

// Estende o acesso da loja (renova a mensalidade). Não mexe em suspensão (ação do admin).
export async function extendAccess(storeId: string, days = 31) {
  const db = supabaseAdmin()
  const { data } = await db.from('stores').select('pro_until').eq('id', storeId).maybeSingle()
  const cur = data?.pro_until ? new Date(data.pro_until) : null
  const base = cur && cur > new Date() ? cur : new Date()
  base.setDate(base.getDate() + days)
  await db.from('stores').update({ plan: 'pro', pro_until: base.toISOString() }).eq('id', storeId)
  return base.toISOString()
}

export async function setSubscriptionId(storeId: string, subId: string) {
  await supabaseAdmin().from('stores').update({ mp_subscription_id: subId }).eq('id', storeId)
}

export async function storeIdBySubscription(subId: string): Promise<string | null> {
  const { data } = await supabaseAdmin().from('stores').select('id').eq('mp_subscription_id', subId).maybeSingle()
  return data?.id ?? null
}

// Validação opcional da assinatura do webhook (x-signature). Só aplica se o segredo estiver setado.
export function verifyWebhookSignature(opts: {
  xSignature?: string | null; xRequestId?: string | null; dataId?: string | null
}): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET
  if (!secret) return true // não configurado -> não bloqueia (configurar depois de testar)
  const { xSignature, xRequestId, dataId } = opts
  if (!xSignature) return false
  let ts = '', v1 = ''
  for (const part of xSignature.split(',')) {
    const [k, val] = part.split('=', 2)
    if (k?.trim() === 'ts') ts = val?.trim()
    if (k?.trim() === 'v1') v1 = val?.trim()
  }
  const manifest = `id:${(dataId || '').toLowerCase()};request-id:${xRequestId || ''};ts:${ts};`
  const sha = createHmac('sha256', secret).update(manifest).digest('hex')
  return sha === v1
}
