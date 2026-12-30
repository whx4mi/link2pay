import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isStorePro, type Store } from '@/lib/store'
import { isOpenNow, nextOpenLabel, type BusinessHours } from '@/lib/hours'
import { parseDeliverySettings, publicDeliverySettings } from '@/lib/delivery'
import { isMissingColumnError } from '@/lib/schemaCompatibility'
import { isMissingThemeTable, readPublishedTheme } from '@/lib/storefrontTheme'
import { withAvailability } from '@/lib/inventoryServer'

// Sempre dinâmico: a vitrine deve refletir o catálogo em tempo real
// (sem cache de fetch/rota do Next, que serviria dados desatualizados).
export const dynamic = 'force-dynamic'

// Vitrine pública: dados da loja + cardápio ativo (categorias + produtos), por slug.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let db
  try { db = supabaseAdmin() }
  catch { return NextResponse.json({ error: 'A vitrine está temporariamente indisponível. Tente novamente mais tarde.', code: 'STORE_UNAVAILABLE' }, { status: 503 }) }
  const baseFields = 'id, name, whatsapp, slug, suspended, plan, pro_until, segment, logo_url, cover_url, accent_color, selfservice_enabled, pay_on_delivery_enabled, open_amount_enabled, open_amount_label, mp_access_token_enc, business_hours'
  let result = await db
    .from('stores')
    .select(`${baseFields}, delivery_settings`)
    .eq('slug', slug)
    .maybeSingle()
  let deliveryPricingAvailable = true
  if (isMissingColumnError(result.error, ['delivery_settings'])) {
    deliveryPricingAvailable = false
    result = await db.from('stores').select(baseFields).eq('slug', slug).maybeSingle()
  }
  if (result.error) {
    console.error('[PublicStore] consulta indisponível', { code: result.error.code })
    return NextResponse.json({ error: 'Não foi possível carregar a loja agora. Tente novamente.', code: 'STORE_UNAVAILABLE' }, { status: 503 })
  }
  // Seleções PostgREST dinâmicas não inferem a forma; a resposta pública abaixo é uma whitelist.
  const store = result.data as unknown as ((Store & { business_hours?: BusinessHours | null }) | null)
  if (!store || store.suspended) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const pro = isStorePro(store)
  const appearance = await db.from('storefront_settings').select('published').eq('store_id', store.id).maybeSingle()
  if (appearance.error && !isMissingThemeTable(appearance.error)) return NextResponse.json({ error: 'Não foi possível carregar a aparência da loja. Tente novamente.' }, { status: 503 })
  const theme = readPublishedTheme(appearance.data?.published, store.accent_color)
  let deliverySettings
  try { deliverySettings = parseDeliverySettings(store.delivery_settings) }
  catch {
    return NextResponse.json({ error: 'Configuração de entrega indisponível. Fale com a loja.' }, { status: 503 })
  }

  let productResult = await db
    .from('products')
    .select('id, name, price, description, image_url, category_id, sold_out, sort_order, presentation, volume, units_per_item, inventory_stock_id')
    .eq('store_id', store.id)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
  if (isMissingColumnError(productResult.error, ['presentation', 'volume', 'units_per_item', 'inventory_stock_id'])) {
    productResult = await db.from('products').select('id, name, price, description, image_url, category_id, sold_out, sort_order').eq('store_id', store.id).eq('active', true).order('sort_order').order('name') as typeof productResult
  }
  if (productResult.error) return NextResponse.json({ error: 'Catálogo temporariamente indisponível. Tente novamente.', code: 'CATALOG_UNAVAILABLE' }, { status: 503 })
  let products
  try { products = await withAvailability(db, store.id, productResult.data || []) }
  catch { return NextResponse.json({ error: 'Não foi possível conferir a disponibilidade dos produtos.' }, { status: 503 }) }

  // Categorias só compõem a vitrine no plano Pro (cardápio completo).
  const { data: categories, error: categoriesError } = pro
    ? await db
        .from('categories')
        .select('id, name, sort_order')
        .eq('store_id', store.id)
        .order('sort_order', { ascending: true })
    : { data: [], error: null }
  if (categoriesError) return NextResponse.json({ error: 'Categorias temporariamente indisponíveis. Tente novamente.', code: 'CATALOG_UNAVAILABLE' }, { status: 503 })

  // No Free, os recursos de cardápio (foto, descrição, categoria) ficam OCULTOS
  // na vitrine — sem apagar nada no banco. Ao reativar o Pro, tudo reaparece.
  const productsOut = pro
    ? (products ?? [])
    : (products ?? []).map(p => ({
        id: p.id,
        name: p.name,
        price: p.price,
        sold_out: p.sold_out,
        description: null,
        image_url: null,
        category_id: null,
        sort_order: p.sort_order,
      }))

  return NextResponse.json({
    store: {
      name: store.name,
      whatsapp: store.whatsapp,
      slug: store.slug,
      pro,
      segment: store.segment ?? 'outros',
      logo_url: store.logo_url ?? null,
      cover_url: store.cover_url ?? null,
      accent_color: store.accent_color ?? null,
      // Pedidos online só quando há acesso ativo, recurso ligado e (para pagamento online) token MP.
      selfservice: pro && !!store.selfservice_enabled,
      pay_on_delivery: pro && !!store.pay_on_delivery_enabled,
      can_pay_online: !!store.mp_access_token_enc,
      open_amount: pro && !!store.open_amount_enabled,
      open_amount_label: store.open_amount_label || 'Pagar um valor',
      is_open: isOpenNow(store.business_hours as BusinessHours | null),
      next_open: nextOpenLabel(store.business_hours as BusinessHours | null),
      business_hours: store.business_hours ?? null,
      delivery_settings: publicDeliverySettings(deliverySettings),
      delivery_pricing_available: deliveryPricingAvailable,
      storefront_theme: theme,
    },
    categories: categories ?? [],
    products: productsOut.map(p => { const { inventory_stock_id: _stock, ...safe } = p as typeof p & { inventory_stock_id?: string }; return safe })
  }, { headers: { 'Cache-Control': 'no-store' } })
}
