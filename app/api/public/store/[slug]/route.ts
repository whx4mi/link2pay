import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Vitrine pública: dados da loja + catálogo ativo, por slug.
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const db = supabaseAdmin()
  const { data: store } = await db
    .from('stores')
    .select('id, name, whatsapp, slug, suspended')
    .eq('slug', params.slug)
    .maybeSingle()
  if (!store || store.suspended) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

  const { data: products } = await db
    .from('products')
    .select('id, name, price')
    .eq('store_id', store.id)
    .eq('active', true)
    .order('name', { ascending: true })

  return NextResponse.json({
    store: { name: store.name, whatsapp: store.whatsapp, slug: store.slug },
    products: products ?? []
  })
}
