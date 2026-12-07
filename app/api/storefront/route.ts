import { NextRequest, NextResponse } from 'next/server'
import { getCurrentStore, hasAccess } from '@/lib/store'
import { supabaseServer } from '@/lib/supabase/server'
import { parseStorefrontTheme, readPublishedTheme, isMissingThemeTable, StorefrontThemeError } from '@/lib/storefrontTheme'
import { isOpenNow, nextOpenLabel } from '@/lib/hours'

export const dynamic = 'force-dynamic'
const unavailable = () => NextResponse.json({ error: 'O editor de aparência aguarda ativação. Fale com o suporte.', ready: false }, { status: 503 })

export async function GET() {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const db = await supabaseServer()
  const [settings, products, categories] = await Promise.all([
    db.from('storefront_settings').select('draft, published, revision').eq('store_id', store.id).maybeSingle(),
    db.from('products').select('id, name, price, description, image_url, category_id, sold_out').eq('store_id', store.id).eq('active', true).order('sort_order').order('name'),
    db.from('categories').select('id, name').eq('store_id', store.id).order('sort_order'),
  ])
  if (isMissingThemeTable(settings.error)) return unavailable()
  if (settings.error || products.error || categories.error) return NextResponse.json({ error: 'Não foi possível carregar o editor. Tente novamente.' }, { status: 503 })
  return NextResponse.json({
    ready: true,
    draft: readPublishedTheme(settings.data?.draft ?? settings.data?.published, store.accent_color),
    published: readPublishedTheme(settings.data?.published, store.accent_color),
    has_published: settings.data?.published != null,
    revision: settings.data?.revision ?? 0,
    store: { name: store.name, slug: store.slug, segment: store.segment, logo_url: store.logo_url, cover_url: store.cover_url, whatsapp: store.whatsapp, is_open: isOpenNow(store.business_hours), next_open: nextOpenLabel(store.business_hours) },
    products: products.data || [], categories: categories.data || [],
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(req: NextRequest) {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body || !['draft', 'publish'].includes(body.action) || !Number.isSafeInteger(body.revision) || body.revision < 0 || body.revision >= 2147483647) return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 })
  let theme
  try { theme = parseStorefrontTheme(body.theme) }
  catch (e) { if (e instanceof StorefrontThemeError) return NextResponse.json({ error: e.message }, { status: 400 }); throw e }
  const db = await supabaseServer()
  const patch = { draft: theme, revision: body.revision + 1, updated_at: new Date().toISOString(), ...(body.action === 'publish' ? { published: theme } : {}) }
  // store_id vem da sessão; revisão evita sobrescrever alterações de outra aba.
  const { data, error } = body.revision === 0
    ? await db.from('storefront_settings').insert({ store_id: store.id, ...patch }).select('revision').single()
    : await db.from('storefront_settings').update(patch).eq('store_id', store.id).eq('revision', body.revision).select('revision').maybeSingle()
  if (isMissingThemeTable(error)) return unavailable()
  if (error?.code === '23505' || (!error && !data)) return NextResponse.json({ error: 'A aparência foi alterada em outra aba. Recarregue o editor antes de salvar.' }, { status: 409 })
  if (error) return NextResponse.json({ error: 'Não foi possível salvar a aparência. Tente novamente.' }, { status: 503 })
  if (!data) return NextResponse.json({ error: 'Não foi possível salvar a aparência.' }, { status: 503 })
  return NextResponse.json({ ok: true, revision: data.revision })
}
