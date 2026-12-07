interface AmountItem { name: string; unit_price: number; quantity: number }

export function calculateOrderAmounts(items: AmountItem[], discount = 0, deliveryFee = 0) {
  const cents = (n: number) => Math.round(n * 100)
  if (!items.length || items.some(i => !Number.isFinite(i.unit_price) || i.unit_price < 0 || !Number.isSafeInteger(i.quantity) || i.quantity < 1)) {
    throw new Error('Itens inválidos no pedido.')
  }
  const subtotalCents = items.reduce((sum, i) => sum + cents(i.unit_price) * i.quantity, 0)
  if (!Number.isSafeInteger(subtotalCents) || !Number.isFinite(discount) || discount < 0 || !Number.isFinite(deliveryFee) || deliveryFee < 0) {
    throw new Error('Valores inválidos no pedido.')
  }
  const discountCents = Math.min(subtotalCents, cents(discount))
  const feeCents = cents(deliveryFee)
  if (!Number.isSafeInteger(feeCents) || !Number.isSafeInteger(subtotalCents - discountCents + feeCents)) throw new Error('Valor do pedido inválido.')
  return { subtotal: subtotalCents / 100, discount: discountCents / 100, deliveryFee: feeCents / 100, total: (subtotalCents - discountCents + feeCents) / 100 }
}

// Distribui o desconto em centavos e divide linhas quando necessário.
// Assim a soma enviada ao MP é exatamente o total salvo, incluindo o frete.
export function buildPaymentItems(items: AmountItem[], discount = 0, deliveryFee = 0) {
  const amounts = calculateOrderAmounts(items, discount, deliveryFee)
  const subtotal = Math.round(amounts.subtotal * 100)
  const target = subtotal - Math.round(amounts.discount * 100)
  const lines = items.map((item, index) => {
    const exact = subtotal ? Math.round(item.unit_price * 100) * item.quantity * target / subtotal : 0
    return { item, index, cents: Math.floor(exact), remainder: exact - Math.floor(exact) }
  })
  let remaining = target - lines.reduce((sum, l) => sum + l.cents, 0)
  for (const line of [...lines].sort((a, b) => b.remainder - a.remainder)) {
    if (remaining <= 0) break
    line.cents++; remaining--
  }
  const result: { id: string; title: string; quantity: number; unit_price: number; currency_id: string }[] = []
  for (const { item, index, cents } of lines) {
    const unit = Math.floor(cents / item.quantity), extra = cents % item.quantity
    if (unit > 0 && item.quantity > extra) result.push({ id: `${index + 1}`, title: item.name, quantity: item.quantity - extra, unit_price: unit / 100, currency_id: 'BRL' })
    if (extra) result.push({ id: `${index + 1}-ajuste`, title: item.name, quantity: extra, unit_price: (unit + 1) / 100, currency_id: 'BRL' })
  }
  if (amounts.deliveryFee > 0) result.push({ id: 'delivery-fee', title: 'Taxa de entrega', quantity: 1, unit_price: amounts.deliveryFee, currency_id: 'BRL' })
  return result
}
