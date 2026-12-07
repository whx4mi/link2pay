import { getStoreApiContext } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'
import { hasAccess } from '@/lib/store'

// Lista categorias da loja do usuário (RLS), ordenadas.
export async function GET(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  const supabase = context.db
  const { data } = await supabase
    .from('categories')
    .select('*')
    .eq('store_id', store.id)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  return NextResponse.json(data ?? [])
}

// Cria uma categoria (recurso Pro).
export async function POST(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  if (!context.admin && !hasAccess(store)) {
    return NextResponse.json({ error: 'Categorias são um recurso do plano Pro.' }, { status: 403 })
  }

  const body = await req.json()
  const name = (body?.name ?? '').toString().trim()
  if (!name) return NextResponse.json({ error: 'Nome da categoria é obrigatório' }, { status: 400 })

  const supabase = context.db
  const { count } = await supabase
    .from('categories')
    .select('id', { count: 'exact', head: true }).eq('store_id', store.id)
  const { error } = await supabase
    .from('categories')
    .insert({ store_id: store.id, name, sort_order: count ?? 0 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
