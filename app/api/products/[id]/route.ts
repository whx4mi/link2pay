import { getStoreApiContext, validateProductCategory } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'
import { isStorePro } from '@/lib/store'

// Edita um produto. Campos ricos só no plano Pro. RLS garante posse.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context

  const body = await req.json()
  const patch: Record<string, unknown> = {}

  if (body?.name != null) {
    const name = body.name.toString().trim()
    if (!name) return NextResponse.json({ error: 'Nome inválido' }, { status: 400 })
    patch.name = name
  }
  if (body?.price != null) {
    const price = Number(body.price)
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: 'Preço inválido' }, { status: 400 })
    }
    patch.price = price
  }

  if (context.admin || isStorePro(store)) {
    if (body?.description !== undefined) {
      patch.description = body.description ? body.description.toString().slice(0, 500) : null
    }
    if (body?.image_url !== undefined) patch.image_url = body.image_url || null
    if (body?.category_id !== undefined) {
      if (body.category_id) {
        const invalid = await validateProductCategory(context.db, store.id, body.category_id)
        if (invalid) return invalid
      }
      patch.category_id = body.category_id || null
    }
    if (body?.sold_out !== undefined) patch.sold_out = Boolean(body.sold_out)
    if (body?.sort_order !== undefined) patch.sort_order = Number(body.sort_order)
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'Nada para atualizar' }, { status: 400 })
  }

  const supabase = context.db
  const { data, error } = await supabase.from('products').update(patch).eq('store_id', store.id).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Registro não encontrado nesta loja.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

// Remove (desativa) um produto. RLS garante que é da loja do usuário.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  const supabase = context.db

  const { data, error } = await supabase
    .from('products')
    .update({ active: false })
    .eq('store_id', store.id).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Registro não encontrado nesta loja.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
