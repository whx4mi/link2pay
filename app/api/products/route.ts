import { getStoreApiContext, validateProductCategory } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'
import { isStorePro } from '@/lib/store'

// Lista produtos da loja do usuário (RLS), ordenados por posição/nome.
export async function GET(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  const supabase = context.db
  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('store_id', store.id)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
  return NextResponse.json(data ?? [])
}

// Cria um produto. Campos ricos (descrição, foto, categoria) só no plano Pro.
export async function POST(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context

  const body = await req.json()
  const name = (body?.name ?? '').toString().trim()
  const price = Number(body?.price)
  if (!name || !Number.isFinite(price) || price < 0) {
    return NextResponse.json({ error: 'Nome e preço válidos são obrigatórios' }, { status: 400 })
  }

  const insert: Record<string, unknown> = { store_id: store.id, name, price }

  // Recursos de cardápio (Pro): descrição, foto, categoria, esgotado, ordenação.
  if (context.admin || isStorePro(store)) {
    if (body?.description != null) insert.description = body.description.toString().slice(0, 500) || null
    if (body?.image_url != null) insert.image_url = body.image_url.toString() || null
    if (body?.category_id) {
      const invalid = await validateProductCategory(context.db, store.id, body.category_id)
      if (invalid) return invalid
      insert.category_id = body.category_id
    }
    if (body?.sold_out != null) insert.sold_out = Boolean(body.sold_out)
    if (body?.sort_order != null) insert.sort_order = Number(body.sort_order)
  }

  const supabase = context.db
  const { error } = await supabase.from('products').insert(insert)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
