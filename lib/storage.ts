import { supabaseAdmin } from '@/lib/supabase/admin'
import { Order } from '@/types'

// Camada de dados service_role para operações internas (webhook, criação de pedido).
// Leituras do painel passam pela sessão do usuário (RLS), não por aqui.
const TABLE = 'orders'

export async function getOrder(id: string): Promise<Order | undefined> {
  const { data, error } = await supabaseAdmin().from(TABLE).select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return (data ?? undefined) as Order | undefined
}

export async function getOrderByPreferenceId(
  preferenceId: string
): Promise<Order | undefined> {
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .select('*')
    .eq('mp_preference_id', preferenceId)
    .maybeSingle()
  if (error) throw error
  return (data ?? undefined) as Order | undefined
}

export async function saveOrder(order: Order): Promise<void> {
  const { error } = await supabaseAdmin().from(TABLE).insert(order)
  if (error) throw error
}

// Attach the provider result without resetting status if a webhook arrived first.
export async function attachOrderPayment(id: string, fields: Pick<Order, 'payment_link' | 'mp_preference_id' | 'whatsapp_message'>): Promise<void> {
  const { data, error } = await supabaseAdmin().from(TABLE).update(fields).eq('id', id).select('id').maybeSingle()
  if (error || !data) throw error || new Error('Pedido indisponível ao salvar o link de pagamento.')
}
export async function cancelUnpaidOrder(id: string): Promise<void> {
  const { error } = await supabaseAdmin().from(TABLE).update({ status: 'cancelled', delivery_status: 'cancelado' }).eq('id', id).eq('status', 'pending')
  if (error) throw error
}

export async function updateOrderStatus(
  id: string,
  status: Order['status'],
  extra?: Partial<Order>
): Promise<Order | null> {
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .update({ status, ...extra })
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) throw error
  return (data ?? null) as Order | null
}
