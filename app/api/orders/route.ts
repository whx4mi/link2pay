import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

// Lista/detalhe de pedidos do lojista logado. RLS garante isolamento por loja.
export async function GET(req: NextRequest) {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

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
