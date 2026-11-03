import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getCurrentStore, hasAccess } from '@/lib/store'

// Lista/detalhe de pedidos do lojista logado. RLS garante isolamento por loja.
export async function GET(req: NextRequest) {
  const store = await getCurrentStore()
  if (!store) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!hasAccess(store)) return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  const supabase = await supabaseServer()

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (id) {
    const { data, error } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
    if (error || !data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
    return NextResponse.json(data)
  }

  const { data } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
  return NextResponse.json(data ?? [])
}
