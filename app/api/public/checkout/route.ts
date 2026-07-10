import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasAccess, Store } from '@/lib/store'
import { isOpenNow, type BusinessHours } from '@/lib/hours'
import { createStoreOrder } from '@/lib/checkout'
import { sendNewOrderEmail } from '@/lib/email'
import { OrderItem } from '@/types'

export const dynamic = 'force-dynamic'

// Limites de sanidade para um endpoint público (sem login).
const MAX_ITEMS = 100
const MAX_QTY = 999
const MAX_TOTAL = 100000

// Checkout público da vitrine: o cliente final monta o pedido e paga.
// Usado pelo carrinho self-service e pelo "pagar um valor" (valor aberto).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 })

  const {
    slug,
    customer_name,
    customer_contact,
    customer_email,
    items,
    fulfillment,
    address,
    notes,
    pay_on_delivery,
    pay_method,
    change_for,
    open_amount,
  } = body

  if (!slug) return NextResponse.json({ error: 'Loja não informada' }, { status: 400 })
  if (!customer_name || !String(customer_name).trim()) {
    return NextResponse.json({ error: 'Informe seu nome.' }, { status: 400 })
  }

  const { data: store } = await supabaseAdmin()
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
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Seu carrinho está vazio.' }, { status: 400 })
    }
    if (items.length > MAX_ITEMS) {
      return NextResponse.json({ error: 'Pedido muito grande.' }, { status: 400 })
    }
    normItems = items.map((i: { name?: string; quantity?: number; unit_price?: number }) => {
      const quantity = Math.floor(Number(i.quantity))
      const unit_price = Number(i.unit_price)
      if (!i.name || !Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QTY ||
          !Number.isFinite(unit_price) || unit_price < 0) {
        throw new Error('item-invalido')
      }
      return { name: String(i.name).slice(0, 120), quantity, unit_price }
    }) as OrderItem[]
  }

  const total = normItems.reduce((a, i) => a + i.unit_price * i.quantity, 0)
  if (total <= 0 || total > MAX_TOTAL) {
    return NextResponse.json({ error: 'Valor do pedido inválido.' }, { status: 400 })
  }

  const onDelivery = !!pay_on_delivery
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
      if (Number.isFinite(cf) && cf > 0) changeFor = Math.round(cf * 100) / 100
    }
  }
  if (!onDelivery && !s.mp_access_token_enc) {
    return NextResponse.json({ error: 'Loja sem pagamento online configurado.' }, { status: 400 })
  }

  const ful = fulfillment === 'delivery' || fulfillment === 'pickup' ? fulfillment : null
  if (ful === 'delivery' && (!address || !String(address).trim())) {
    return NextResponse.json({ error: 'Informe o endereço de entrega.' }, { status: 400 })
  }

  try {
    const order = await createStoreOrder(s, {
      customer_name: String(customer_name).slice(0, 120),
      customer_contact: customer_contact ? String(customer_contact).slice(0, 60) : undefined,
      customer_email: customer_email ? String(customer_email).slice(0, 120) : undefined,
      items: normItems,
      fulfillment: ful,
      address: ful === 'delivery' ? String(address).slice(0, 300) : null,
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
    if (err instanceof Error && err.message === 'item-invalido') {
      return NextResponse.json({ error: 'Itens inválidos no pedido.' }, { status: 400 })
    }
    console.error('[Checkout público]', err)
    return NextResponse.json({ error: 'Não foi possível criar o pedido. Tente novamente.' }, { status: 500 })
  }
}
