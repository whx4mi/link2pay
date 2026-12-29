import { MercadoPagoConfig, Preference } from 'mercadopago'
import { v4 as uuidv4 } from 'uuid'
import { decrypt } from '@/lib/crypto'
import { saveOrder, attachOrderPayment, cancelUnpaidOrder } from '@/lib/storage'
import { Store } from '@/lib/store'
import { Order, OrderItem } from '@/types'
import { calculateOrderAmounts, buildPaymentItems } from '@/lib/orderAmounts'

export type PaymentMethod = 'pix' | 'credit_card' | 'debit_card'

export interface CheckoutInput {
  customer_name: string
  customer_contact?: string
  customer_email?: string
  items: OrderItem[]
  discount?: number
  coupon_code?: string
  delivery_fee?: number
  delivery_zone?: string | null
  delivery_estimate_min?: number | null
  delivery_estimate_max?: number | null
  payment_methods?: PaymentMethod[]
  expires_hours?: number
  fulfillment?: 'delivery' | 'pickup' | null
  address?: string | null
  notes?: string | null
  pay_on_delivery?: boolean
  pay_method?: 'pix' | 'cartao' | 'dinheiro' | null
  change_for?: number | null
  source?: string
}

const ALL_METHODS: PaymentMethod[] = ['pix', 'credit_card', 'debit_card']

// Cria um pedido da loja: gera a preferência do Mercado Pago (token da loja)
// ou registra um pedido "pague na entrega" (sem link). Persiste e retorna o pedido.
export async function createStoreOrder(store: Store, input: CheckoutInput): Promise<Order> {
  const items = input.items || []
  if (!input.customer_name || items.length === 0) {
    throw new Error('Dados inválidos')
  }

  const { discount, deliveryFee, total } = calculateOrderAmounts(items, input.discount ?? 0, input.fulfillment === 'delivery' ? input.delivery_fee ?? 0 : 0)
  if (total <= 0 || total > 100000) throw new Error('Valor do pedido inválido.')
  const supportsDeliveryPricing = Object.prototype.hasOwnProperty.call(store, 'delivery_settings')
  if (!supportsDeliveryPricing && (deliveryFee > 0 || input.delivery_zone || input.delivery_estimate_min != null || input.delivery_estimate_max != null)) {
    throw new Error('As configurações de entrega ainda não estão disponíveis nesta loja.')
  }
  const payment_methods = input.payment_methods?.length ? input.payment_methods : ALL_METHODS
  const expires_hours = input.expires_hours || 24
  const orderId = uuidv4()
  const base = process.env.NEXT_PUBLIC_URL

  let payment_link: string | undefined
  let mp_preference_id: string | undefined
  let whatsapp_message: string | undefined

  // Persist first: the database atomically reserves all shared stock before any
  // payment preference can be issued. A failed reservation creates no order.
  const order: Order = {
    id: orderId, store_id: store.id, customer_name: input.customer_name,
    customer_contact: input.customer_contact, customer_email: input.customer_email,
    items, discount, total, payment_methods, expires_hours, status: 'pending',
    fulfillment: input.fulfillment ?? null, address: input.address ?? null, notes: input.notes ?? null,
    pay_on_delivery: !!input.pay_on_delivery,
    pay_method: input.pay_on_delivery ? input.pay_method ?? null : null,
    change_for: input.pay_on_delivery && input.pay_method === 'dinheiro' ? input.change_for ?? null : null,
    source: input.source || 'manual', created_at: new Date().toISOString(),
  }
  if (supportsDeliveryPricing) Object.assign(order, { delivery_fee: deliveryFee,
    delivery_zone: input.fulfillment === 'delivery' ? input.delivery_zone ?? null : null,
    delivery_estimate_min: input.fulfillment === 'delivery' ? input.delivery_estimate_min ?? null : null,
    delivery_estimate_max: input.fulfillment === 'delivery' ? input.delivery_estimate_max ?? null : null })
  if (input.coupon_code) order.coupon_code = input.coupon_code
  if (!input.pay_on_delivery && !store.mp_access_token_enc) throw new Error('Loja sem Mercado Pago configurado')
  await saveOrder(order)

  try {
    if (!input.pay_on_delivery) {
      if (!store.mp_access_token_enc) {
        throw new Error('Loja sem Mercado Pago configurado')
      }
      const mp = new MercadoPagoConfig({ accessToken: decrypt(store.mp_access_token_enc) })

      const excluded: string[] = []
      if (!payment_methods.includes('credit_card')) excluded.push('credit_card')
      if (!payment_methods.includes('debit_card')) excluded.push('debit_card')
      if (!payment_methods.includes('pix')) excluded.push('bank_transfer')

      const preference = await new Preference(mp).create({
        body: {
          external_reference: orderId,
          items: buildPaymentItems(items, discount, deliveryFee),
          payment_methods: { excluded_payment_types: excluded.map(id => ({ id })) },
          expires: true,
          expiration_date_from: order.created_at,
          expiration_date_to: new Date(Date.now() + expires_hours * 3600 * 1000).toISOString(),
          back_urls: {
            success: `${base}/p/${orderId}?status=success`,
            failure: `${base}/p/${orderId}?status=failure`,
            pending: `${base}/p/${orderId}?status=pending`,
          },
          notification_url: `${base}/api/webhook?store=${store.id}`,
        },
      })
      payment_link = preference.init_point!
      mp_preference_id = preference.id

      const waText = encodeURIComponent(
        `Olá ${input.customer_name}! 👋\n\nSeu pedido está pronto para pagamento:\n\n` +
        items.map(i => `• ${i.quantity}x ${i.name}`).join('\n') +
        (discount ? `\n💰 Desconto: R$ ${discount.toFixed(2)}` : '') +
        (deliveryFee ? `\n🛵 Entrega: R$ ${deliveryFee.toFixed(2)}` : '') +
        `\n\n💳 *Total: R$ ${total.toFixed(2)}*\n\n🔗 Pague aqui:\n${payment_link}`
      )
      whatsapp_message = `https://wa.me/?text=${waText}`
      await attachOrderPayment(orderId, { payment_link, mp_preference_id, whatsapp_message })
      Object.assign(order, { payment_link, mp_preference_id, whatsapp_message })
    }
    return order
  } catch (error) {
    // A provider/persistence failure cannot leave stock held by an invisible order.
    try { await cancelUnpaidOrder(orderId) } catch (releaseError) { console.error('[checkout] falha ao liberar reserva', { orderId, releaseError }) }
    throw error
  }
}
