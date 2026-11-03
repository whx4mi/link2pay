import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore, hasAccess } from '@/lib/store'

// Edita uma categoria (nome / ordenação). RLS garante posse. Recurso Pro.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) {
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

  const supabase = await supabaseServer()
  const { error } = await supabase.from('categories').update(patch).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

// Remove a categoria. Produtos ligados ficam sem categoria (ON DELETE SET NULL).
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const supabase = await supabaseServer()
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
