import { getStoreApiContext } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'


// Lista/detalhe de pedidos do lojista logado. RLS garante isolamento por loja.
export async function GET(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  const supabase = context.db

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (id) {
    const { data, error } = await supabase.from('orders').select('*').eq('store_id', store.id).eq('id', id).maybeSingle()
    if (error || !data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
    return NextResponse.json(data)
  }

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('store_id', store.id)
    .order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: 'Não foi possível carregar seus pedidos. Tente novamente.' }, { status: 503 })
  return NextResponse.json(data ?? [])
}
