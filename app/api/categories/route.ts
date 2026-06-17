import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore, isStorePro } from '@/lib/store'

// Lista categorias da loja do usuário (RLS), ordenadas.
export async function GET() {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { data } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  return NextResponse.json(data ?? [])
}

// Cria uma categoria (recurso Pro).
export async function POST(req: NextRequest) {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!isStorePro(store)) {
    return NextResponse.json({ error: 'Categorias são um recurso do plano Pro.' }, { status: 403 })
  }

  const body = await req.json()
  const name = (body?.name ?? '').toString().trim()
  if (!name) return NextResponse.json({ error: 'Nome da categoria é obrigatório' }, { status: 400 })

  const supabase = supabaseServer()
  const { count } = await supabase
    .from('categories')
    .select('id', { count: 'exact', head: true })
  const { error } = await supabase
    .from('categories')
    .insert({ store_id: store.id, name, sort_order: count ?? 0 })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
