import type { DeliverySettings } from '@/lib/delivery'
import type { StorefrontTheme } from '@/lib/storefrontTheme'

export interface VitrineStore {
  name: string; whatsapp: string | null; slug: string; segment?: string
  logo_url?: string | null; cover_url?: string | null; accent_color?: string | null
  selfservice?: boolean; pay_on_delivery?: boolean; can_pay_online?: boolean
  open_amount?: boolean; open_amount_label?: string
  is_open?: boolean; next_open?: string | null
  delivery_settings?: DeliverySettings
  storefront_theme?: StorefrontTheme
}
