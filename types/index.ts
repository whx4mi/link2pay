export interface OrderItem {
  name: string
  quantity: number
  unit_price: number
}

export interface Order {
  id: string
  customer_name: string
  customer_contact?: string
  items: OrderItem[]
  discount?: number
  total: number
  payment_methods: ('pix' | 'credit_card' | 'debit_card')[]
  expires_hours: number
  mp_preference_id?: string
  payment_link?: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  whatsapp_message?: string
  created_at: string
  paid_at?: string
}
