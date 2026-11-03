import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore, hasAccess, isStorePro } from '@/lib/store'

// Edita um produto. Campos ricos só no plano Pro. RLS garante posse.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })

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

  if (isStorePro(store)) {
    if (body?.description !== undefined) {
      patch.description = body.description ? body.description.toString().slice(0, 500) : null
    }
    if (body?.image_url !== undefined) patch.image_url = body.image_url || null
    if (body?.category_id !== undefined) patch.category_id = body.category_id || null
    if (body?.sold_out !== undefined) patch.sold_out = Boolean(body.sold_out)
    if (body?.sort_order !== undefined) patch.sort_order = Number(body.sort_order)
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'Nada para atualizar' }, { status: 400 })
  }

  const supabase = await supabaseServer()
  const { error } = await supabase.from('products').update(patch).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

// Remove (desativa) um produto. RLS garante que é da loja do usuário.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const supabase = await supabaseServer()

  const { error } = await supabase
    .from('products')
    .update({ active: false })
    .eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
