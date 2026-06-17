import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

// Lista produtos da loja do usuário (RLS).
export async function GET() {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('active', true)
    .order('name', { ascending: true })
  return NextResponse.json(data ?? [])
}

// Cria um produto no catálogo da loja.
export async function POST(req: NextRequest) {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { name, price } = await req.json()
  if (!name || price == null || Number(price) < 0) {
    return NextResponse.json({ error: 'Nome e preço válidos são obrigatórios' }, { status: 400 })
  }

  const { data: store } = await supabase
    .from('stores')
    .select('id')
    .eq('owner_id', user.id)
    .maybeSingle()
  if (!store) return NextResponse.json({ error: 'Loja não encontrada' }, { status: 400 })

  const { error } = await supabase
    .from('products')
    .insert({ store_id: store.id, name, price: Number(price) })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
