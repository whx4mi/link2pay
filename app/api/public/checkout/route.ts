import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasAccess, Store } from '@/lib/store'
import { isOpenNow, type BusinessHours } from '@/lib/hours'
import { createStoreOrder } from '@/lib/checkout'
import { sendNewOrderEmail } from '@/lib/email'
import {
  parseRequestedCatalogItems,
  PublicCheckoutValidationError,
  resolveCatalogItems,
} from '@/lib/publicCheckout'
import { OrderItem } from '@/types'
import { parseDeliverySettings, quoteDelivery, formatPostalDeliveryAddress, DeliveryValidationError } from '@/lib/delivery'
import { lookupPostalCode } from '@/lib/postalCodeServer'
import { parsePostalDeliveryInput, PostalCodeError } from '@/lib/postalCode'
import { resolvePostalDelivery } from '@/lib/postalDeliveryServer'
import { calculateOrderAmounts } from '@/lib/orderAmounts'
import { CouponValidationError } from '@/lib/coupons'
import { CouponUnavailableError, resolveCoupon } from '@/lib/couponServer'
import { withAvailability } from '@/lib/inventoryServer'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Limites de sanidade para um endpoint público (sem login).
const MAX_TOTAL = 100000
const MAX_CHECKOUTS_PER_CLIENT_MINUTE = 30
const MAX_CHECKOUTS_PER_STORE_MINUTE = 120

function clientRateLimitKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const address = forwarded || req.headers.get('x-real-ip')?.trim() || 'unknown'
  return createHash('sha256').update(address.slice(0, 128)).digest('hex')
}

// Checkout público da vitrine: o cliente final monta o pedido e paga.
// Usado pelo carrinho self-service e pelo "pagar um valor" (valor aberto).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 })

  const {
    slug,
    customer_name,
    customer_contact,
    items,
    fulfillment,
    address,
    notes,
    pay_on_delivery,
    pay_method,
    change_for,
    open_amount,
    delivery_zone_id,
    delivery_address,
    expected_total,
    coupon_code,
  } = body

  if (!slug) return NextResponse.json({ error: 'Loja não informada' }, { status: 400 })
  if (!customer_name || !String(customer_name).trim()) {
    return NextResponse.json({ error: 'Informe seu nome.' }, { status: 400 })
  }

  const db = supabaseAdmin()
  const { data: store } = await db
    .from('stores')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 404 })

  const s = store as Store
  if (!hasAccess(s)) {
    return NextResponse.json({ error: 'Esta loja não está aceitando pedidos no momento.' }, { status: 403 })
  }
  if (!isOpenNow((s as unknown as { business_hours?: BusinessHours | null }).business_hours)) {
    return NextResponse.json({ error: 'A loja está fechada no momento. Tente durante o horário de funcionamento.' }, { status: 403 })
  }

  // Limite distribuído e atômico: protege tanto pedidos de catálogo quanto
  // valor aberto antes de criar preferência, pedido ou e-mail.
  const { data: allowed, error: rateLimitError } = await db.rpc('claim_public_checkout', {
    p_store_id: s.id,
    p_client_key: clientRateLimitKey(req),
    p_store_limit: MAX_CHECKOUTS_PER_STORE_MINUTE,
    p_client_limit: MAX_CHECKOUTS_PER_CLIENT_MINUTE,
  })
  if (rateLimitError) {
    console.error('[Checkout] rate limiter indisponível', rateLimitError)
    return NextResponse.json({ error: 'Checkout temporariamente indisponível.' }, { status: 503 })
  }
  if (!allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Aguarde um minuto e tente novamente.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    )
  }

  // Monta os itens: ou um valor aberto, ou o carrinho enviado.
  let normItems: OrderItem[]
  if (open_amount !== undefined && open_amount !== null) {
    if (!s.open_amount_enabled) {
      return NextResponse.json({ error: 'Pagamento de valor aberto não disponível.' }, { status: 403 })
    }
    const amount = Number(open_amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Informe um valor válido.' }, { status: 400 })
    }
    normItems = [{ name: s.open_amount_label || 'Pagamento', quantity: 1, unit_price: Math.round(amount * 100) / 100 }]
  } else {
    if (!s.selfservice_enabled) {
      return NextResponse.json({ error: 'Pedidos online não estão habilitados nesta loja.' }, { status: 403 })
    }
    try {
      const requested = parseRequestedCatalogItems(items)
      const { data: products, error } = await db
        .from('products')
        .select('*')
        .eq('store_id', s.id)
        .eq('active', true)
        .in('id', requested.map(item => item.id))
      if (error) throw error
      normItems = resolveCatalogItems(requested, await withAvailability(db, s.id, products ?? [])) as OrderItem[]
    } catch (error) {
      if (error instanceof PublicCheckoutValidationError) {
        return NextResponse.json({ error: error.message }, { status: error.status })
      }
      console.error('[Checkout] falha ao resolver catálogo', error)
      return NextResponse.json({ error: 'Não foi possível validar o carrinho.' }, { status: 503 })
    }
  }

  const isOpenAmount = open_amount !== undefined && open_amount !== null
  const ful = isOpenAmount ? null : fulfillment === 'delivery' || fulfillment === 'pickup' ? fulfillment : null
  if (!isOpenAmount && !ful) {
    return NextResponse.json({ error: 'Escolha entrega ou retirada.' }, { status: 400 })
  }
  let deliverySettings
  try { deliverySettings = parseDeliverySettings(s.delivery_settings) }
  catch {
    return NextResponse.json({ error: 'Configuração de entrega indisponível. Fale com a loja.' }, { status: 503 })
  }
  const subtotal = calculateOrderAmounts(normItems).subtotal
  let delivery
  let orderAddress = ful === 'delivery' ? String(address || '').trim().slice(0, 300) : null
  try {
    let zoneId = delivery_zone_id
    let distanceQuote
    if (ful === 'delivery' && deliverySettings.enabled && deliverySettings.lookup_by_cep) {
      const input = parsePostalDeliveryInput(delivery_address)
      const postal = await lookupPostalCode(input.cep)
      // Valida número/complemento antes de enviar qualquer endereço ao roteador.
      orderAddress = formatPostalDeliveryAddress(postal, input, 'Bairro informado pelo CEP')
      const result = await resolvePostalDelivery(deliverySettings, postal, input, delivery_zone_id)
      if (!result.zone && !result.distance) throw new DeliveryValidationError('Consulte o frete para o endereço completo ou escolha uma das áreas atendidas.')
      zoneId = result.zone?.id
      distanceQuote = result.distance
      orderAddress = formatPostalDeliveryAddress(postal, input, result.zone?.name || 'Bairro não identificado pelo CEP')
    }
    if (ful === 'delivery' && !orderAddress) throw new DeliveryValidationError('Informe o endereço de entrega.')
    delivery = quoteDelivery(deliverySettings, ful, zoneId, subtotal, distanceQuote)
  }
  catch (error) {
    if (error instanceof PostalCodeError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    if (error instanceof DeliveryValidationError) return NextResponse.json({ error: error.message, code: 'DELIVERY_ADDRESS_INVALID' }, { status: 400 })
    throw error
  }
  let coupon: { code: string; discount: number } | undefined
  if (coupon_code !== undefined && coupon_code !== null && coupon_code !== '') {
    if (isOpenAmount) return NextResponse.json({ error: 'Cupons são válidos somente para produtos do catálogo.' }, { status: 400 })
    try { coupon = await resolveCoupon(s.id, coupon_code, subtotal) }
    catch (e) {
      if (e instanceof CouponValidationError) return NextResponse.json({ error: e.message }, { status: 400 })
      return NextResponse.json({ error: e instanceof CouponUnavailableError ? e.message : 'Não foi possível validar o cupom.' }, { status: 503 })
    }
  }
  const total = calculateOrderAmounts(normItems, coupon?.discount ?? 0, delivery.fee).total
  if (total <= 0 || total > MAX_TOTAL) {
    return NextResponse.json({ error: total <= 0 ? 'O total após o desconto deve ser maior que zero.' : 'Valor do pedido inválido.' }, { status: 400 })
  }
  if (expected_total !== undefined && (typeof expected_total !== 'number' || !Number.isFinite(expected_total) || Math.round(expected_total * 100) !== Math.round(total * 100))) {
    return NextResponse.json({ error: 'Os preços, o cupom ou a taxa de entrega mudaram. Revise o carrinho atualizado.' }, { status: 409 })
  }

  const onDelivery = !!pay_on_delivery
  if (isOpenAmount && onDelivery) return NextResponse.json({ error: 'Pagamento de valor aberto deve ser online.' }, { status: 400 })
  if (onDelivery && !s.pay_on_delivery_enabled) {
    return NextResponse.json({ error: 'Pagamento na entrega não disponível.' }, { status: 403 })
  }
  let payMethod: 'pix' | 'cartao' | 'dinheiro' | null = null
  let changeFor: number | null = null
  if (onDelivery) {
    if (!['pix', 'cartao', 'dinheiro'].includes(pay_method)) {
      return NextResponse.json({ error: 'Escolha a forma de pagamento na entrega.' }, { status: 400 })
    }
    payMethod = pay_method
    if (pay_method === 'dinheiro' && change_for != null && change_for !== '') {
      const cf = Number(change_for)
      if (!Number.isFinite(cf) || Math.round(cf * 100) < Math.round(total * 100)) {
        return NextResponse.json({ error: 'O valor para troco deve cobrir o total com a entrega.' }, { status: 400 })
      }
      changeFor = Math.round(cf * 100) / 100
    }
  }
  if (!onDelivery && !s.mp_access_token_enc) {
    return NextResponse.json({ error: 'Loja sem pagamento online configurado.' }, { status: 400 })
  }

  try {
    const order = await createStoreOrder(s, {
      customer_name: String(customer_name).slice(0, 120),
      customer_contact: customer_contact ? String(customer_contact).slice(0, 60) : undefined,
      items: normItems,
      discount: coupon?.discount,
      coupon_code: coupon?.code,
      fulfillment: ful,
      delivery_fee: delivery.fee,
      delivery_zone: delivery.zone,
      delivery_estimate_min: delivery.estimate_min,
      delivery_estimate_max: delivery.estimate_max,
      address: orderAddress,
      notes: notes ? String(notes).slice(0, 500) : null,
      pay_on_delivery: onDelivery,
      pay_method: payMethod,
      change_for: changeFor,
      source: open_amount !== undefined && open_amount !== null ? 'open_amount' : 'selfservice',
    })

    // Avisa o lojista do novo pedido (não bloqueia a resposta se o e-mail falhar).
    if (s.notify_email) {
      try {
        await sendNewOrderEmail(order, s.notify_email)
      } catch (e) {
        console.error('[Checkout] falha ao notificar lojista', e)
      }
    }

    return NextResponse.json({
      id: order.id,
      payment_link: order.payment_link ?? null,
      pay_on_delivery: order.pay_on_delivery,
    })
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'P0001') return NextResponse.json({ error: 'message' in err && String(err.message).includes('Estoque insuficiente') ? 'Estoque compartilhado insuficiente. Reduza as quantidades de unidade, pack ou fardo e tente novamente.' : 'O preço ou estoque mudou. Revise o carrinho atualizado.' }, { status: 409 })
    console.error('[Checkout público]', err)
    return NextResponse.json({ error: 'Não foi possível criar o pedido. Tente novamente.' }, { status: 500 })
  }
}
