import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isStorePro } from '@/lib/store'
import { isOpenNow, nextOpenLabel, type BusinessHours } from '@/lib/hours'

// Sempre dinâmico: a vitrine deve refletir o catálogo em tempo real
// (sem cache de fetch/rota do Next, que serviria dados desatualizados).
export const dynamic = 'force-dynamic'

// Vitrine pública: dados da loja + cardápio ativo (categorias + produtos), por slug.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = supabaseAdmin()
  const { data: store } = await db
    .from('stores')
    .select('id, name, whatsapp, slug, suspended, plan, pro_until, segment, logo_url, cover_url, accent_color, selfservice_enabled, pay_on_delivery_enabled, open_amount_enabled, open_amount_label, mp_access_token_enc, business_hours')
    .eq('slug', slug)
    .maybeSingle()
  if (!store || store.suspended) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const pro = isStorePro(store)

  const { data: products } = await db
    .from('products')
    .select('id, name, price, description, image_url, category_id, sold_out, sort_order')
    .eq('store_id', store.id)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })

  // Categorias só compõem a vitrine no plano Pro (cardápio completo).
  const { data: categories } = pro
    ? await db
        .from('categories')
        .select('id, name, sort_order')
        .eq('store_id', store.id)
        .order('sort_order', { ascending: true })
    : { data: [] }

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
    },
    categories: categories ?? [],
    products: productsOut
  })
}
