export interface OrderItem {
  name: string
  quantity: number
  unit_price: number
}

export interface Category {
  id: string
  store_id: string
  name: string
  sort_order: number
  created_at: string
}

export interface Product {
  id: string
  store_id: string
  name: string
  price: number
  active: boolean
  description?: string | null
  image_url?: string | null
  category_id?: string | null
  sort_order?: number
  sold_out?: boolean
  created_at: string
}

export interface Order {
  id: string
  store_id?: string
  customer_name: string
  customer_contact?: string
  customer_email?: string
  items: OrderItem[]
  discount?: number
  coupon_code?: string | null
  total: number
  delivery_fee?: number
  delivery_zone?: string | null
  delivery_estimate_min?: number | null
  delivery_estimate_max?: number | null
  payment_methods: ('pix' | 'credit_card' | 'debit_card')[]
  expires_hours: number
  mp_preference_id?: string
  payment_link?: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  whatsapp_message?: string
  fulfillment?: 'delivery' | 'pickup' | null
  address?: string | null
  notes?: string | null
  pay_on_delivery?: boolean
  source?: string
  delivery_status?: 'recebido' | 'confirmado' | 'em_separacao' | 'saiu_entrega' | 'entregue' | 'pronto_retirada' | 'retirado' | 'cancelado'
  delivered_at?: string | null
  delivered_by?: 'cliente' | 'lojista' | null
  pay_method?: 'pix' | 'cartao' | 'dinheiro' | null
  change_for?: number | null
  created_at: string
  paid_at?: string
  reminded_at?: string
}
