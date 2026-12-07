import { Resend } from 'resend'
import { escapeHtml as esc, safeHttpUrl, safeSubjectText } from '@/lib/outputEncoding'
import { Order } from '@/types'

// Remetente. Deve usar um domínio verificado no Resend.
// Padrão = remetente de teste do Resend (só entrega no e-mail da sua conta Resend).
// Em produção, defina EMAIL_FROM no Vercel, ex.: 'Link2Pay <avisos@seudominio.com>'.
const FROM = process.env.EMAIL_FROM || 'Link2Pay <onboarding@resend.dev>'

// Bloco de entrega/retirada reutilizado nos avisos ao lojista.
function deliveryHtml(order: Order): string {
  const ful = order.fulfillment === 'delivery' ? '🛵 Entrega'
    : order.fulfillment === 'pickup' ? '🏪 Retirada' : ''
  if (!ful && !order.address && !order.notes) return ''
  return [
    ful ? `<p><strong>Tipo:</strong> ${ful}</p>` : '',
    order.address ? `<p><strong>Endereço:</strong> ${esc(order.address)}</p>` : '',
    order.notes ? `<p><strong>Observações:</strong> ${esc(order.notes)}</p>` : '',
    order.fulfillment === 'delivery' ? `<p><strong>Taxa de entrega:</strong> ${Number(order.delivery_fee || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>` : '',
    order.delivery_zone ? `<p><strong>Área:</strong> ${esc(order.delivery_zone)}</p>` : '',
    order.delivery_estimate_min != null && order.delivery_estimate_max != null ? `<p><strong>Estimativa após confirmação:</strong> ${Number(order.delivery_estimate_min)}–${Number(order.delivery_estimate_max)} min</p>` : '',
  ].join('')
}

// Aviso ao LOJISTA de que um novo pedido chegou pela vitrine (self-service).
// Usado principalmente para "pagar na entrega", que não gera evento de pagamento.
export async function sendNewOrderEmail(order: Order, notifyEmail: string) {
  if (!notifyEmail) return
  const resend = new Resend(process.env.RESEND_API_KEY)
  const total = order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const items = order.items
    .map(i => `• ${i.quantity}x ${esc(i.name)} — ${(i.quantity * i.unit_price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`)
    .join('\n')
  const pay = order.pay_on_delivery
    ? `💵 Pagamento na ${order.fulfillment === 'delivery' ? 'entrega' : 'retirada'}`
    : '⏳ Aguardando pagamento online'

  await resend.emails.send({
    from: FROM,
    to: notifyEmail,
    subject: `🛎️ Novo pedido — ${safeSubjectText(order.customer_name)} (${total})`,
    html: `
      <div style="font-family:monospace;max-width:600px;margin:0 auto;padding:24px;background:#0f0f0f;color:#e0e0e0;border-radius:8px">
        <h2 style="color:#00e096;margin:0 0 16px">🛎️ Novo pedido recebido</h2>
        <p><strong>Cliente:</strong> ${esc(order.customer_name)}</p>
        ${order.customer_contact ? `<p><strong>Contato:</strong> ${esc(order.customer_contact)}</p>` : ''}
        <p style="color:#00e096"><strong>${pay}</strong></p>
        <hr style="border-color:#333;margin:16px 0"/>
        ${deliveryHtml(order)}
        <p><strong>Itens:</strong></p>
        <pre style="background:#1a1a1a;padding:12px;border-radius:4px;color:#ccc;white-space:pre-wrap">${items}</pre>
        <p style="font-size:20px;color:#00e096"><strong>Total: ${total}</strong></p>
        <hr style="border-color:#333;margin:16px 0"/>
        <p style="color:#666;font-size:12px">ID do pedido: ${order.id}</p>
      </div>
    `
  })
}

// Recibo enviado ao CLIENTE quando o pagamento é confirmado.
export async function sendCustomerReceiptEmail(order: Order, storeName: string) {
  if (!order.customer_email) return
  const resend = new Resend(process.env.RESEND_API_KEY)
  const total = order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const items = order.items
    .map(i => `• ${i.quantity}x ${esc(i.name)} — ${(i.quantity * i.unit_price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`)
    .join('\n')

  await resend.emails.send({
    from: FROM,
    to: order.customer_email,
    subject: `Recibo de pagamento — ${safeSubjectText(storeName)} (${total})`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#222">
        <h2 style="color:#00a86b;margin:0 0 8px">✅ Pagamento confirmado</h2>
        <p>Olá ${esc(order.customer_name)}, recebemos seu pagamento. Obrigado!</p>
        <p style="color:#666"><strong>${esc(storeName)}</strong></p>
        <hr style="border:none;border-top:1px solid #eee;margin:16px 0"/>
        <pre style="background:#f6f6f6;padding:12px;border-radius:6px;white-space:pre-wrap">${items}</pre>
        ${deliveryHtml(order)}
        <p style="font-size:20px"><strong>Total: ${total}</strong></p>
        <p style="color:#999;font-size:12px">Pedido ${esc(order.id)}</p>
      </div>
    `
  })
}

// Lembrete enviado ao CLIENTE de link de pagamento ainda em aberto.
export async function sendPaymentReminderEmail(order: Order, storeName: string) {
  if (!order.customer_email || !order.payment_link) return
  const paymentUrl = safeHttpUrl(order.payment_link)
  if (!paymentUrl) return
  const resend = new Resend(process.env.RESEND_API_KEY)
  const total = order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  await resend.emails.send({
    from: FROM,
    to: order.customer_email,
    subject: `⏰ Seu pagamento ainda está em aberto — ${safeSubjectText(storeName)} (${total})`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#222">
        <h2 style="margin:0 0 8px">⏰ Pagamento em aberto</h2>
        <p>Olá ${esc(order.customer_name)}, seu pedido em <strong>${esc(storeName)}</strong> ainda não foi pago e o link vai expirar em breve.</p>
        <p style="font-size:20px"><strong>Total: ${total}</strong></p>
        <p style="margin:24px 0">
          <a href="${esc(paymentUrl)}" style="background:#00a86b;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:bold;display:inline-block">Pagar agora</a>
        </p>
        <p style="color:#999;font-size:12px">Pedido ${esc(order.id)}</p>
      </div>
    `
  })
}

export async function sendPaymentConfirmationEmail(order: Order, notifyEmail: string) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  const total = order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const items = order.items
    .map(i => `• ${i.quantity}x ${esc(i.name)} — ${(i.quantity * i.unit_price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`)
    .join('\n')

  const paidAt = order.paid_at
    ? new Date(order.paid_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    : 'Agora'

  await resend.emails.send({
    from: FROM,
    to: notifyEmail,
    subject: `✅ Pagamento confirmado — ${safeSubjectText(order.customer_name)} (${total})`,
    html: `
      <div style="font-family:monospace;max-width:600px;margin:0 auto;padding:24px;background:#0f0f0f;color:#e0e0e0;border-radius:8px">
        <h2 style="color:#00e096;margin:0 0 16px">✅ Pagamento Confirmado</h2>
        <p><strong>Cliente:</strong> ${esc(order.customer_name)}</p>
        ${order.customer_contact ? `<p><strong>Contato:</strong> ${esc(order.customer_contact)}</p>` : ''}
        <p><strong>Pago em:</strong> ${paidAt}</p>
        <hr style="border-color:#333;margin:16px 0"/>
        ${deliveryHtml(order)}
        <p><strong>Itens:</strong></p>
        <pre style="background:#1a1a1a;padding:12px;border-radius:4px;color:#ccc">${items}</pre>
        ${order.discount ? `<p><strong>Desconto:</strong> -${order.discount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>` : ''}
        <p style="font-size:20px;color:#00e096"><strong>Total: ${total}</strong></p>
        <hr style="border-color:#333;margin:16px 0"/>
        <p style="color:#666;font-size:12px">ID do pedido: ${esc(order.id)}</p>
        <p style="color:#666;font-size:12px">ID MP: ${esc(order.mp_preference_id)}</p>
      </div>
    `
  })
}
