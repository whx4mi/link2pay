import { getStoreApiContext } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'
import { hasAccess } from '@/lib/store'

// Edita uma categoria (nome / ordenação). RLS garante posse. Recurso Pro.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  if (!context.admin && !hasAccess(store)) {
    return NextResponse.json({ error: 'Categorias são um recurso do plano Pro.' }, { status: 403 })
  }

  const body = await req.json()
  const patch: { name?: string; sort_order?: number } = {}
  if (body?.name != null) {
    const name = body.name.toString().trim()
    if (!name) return NextResponse.json({ error: 'Nome inválido' }, { status: 400 })
    patch.name = name
  }
  if (body?.sort_order != null) patch.sort_order = Number(body.sort_order)
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'Nada para atualizar' }, { status: 400 })
  }

  const supabase = context.db
  const { data, error } = await supabase.from('categories').update(patch).eq('store_id', store.id).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Registro não encontrado nesta loja.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

// Remove a categoria. Produtos ligados ficam sem categoria (ON DELETE SET NULL).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  const supabase = context.db
  const { data, error } = await supabase.from('categories').delete().eq('store_id', store.id).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Registro não encontrado nesta loja.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
