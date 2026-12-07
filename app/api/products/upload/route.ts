import { getStoreApiContext } from '@/lib/storeApiContext'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasAccess } from '@/lib/store'

const MAX_BYTES = 3 * 1024 * 1024
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

// Upload de foto de produto (recurso Pro). Salva em product-images/{store_id}/...
export async function POST(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store } = context
  if (!context.admin && !hasAccess(store)) {
    return NextResponse.json({ error: 'Fotos de produto são um recurso do plano Pro.' }, { status: 403 })
  }

  const form = await req.formData()
  const file = form.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Arquivo não enviado' }, { status: 400 })
  }
  const ext = EXT[file.type]
  if (!ext) return NextResponse.json({ error: 'Formato inválido (use JPG, PNG ou WEBP)' }, { status: 400 })
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Imagem muito grande (máx. 3MB)' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const path = `${store.id}/${crypto.randomUUID()}.${ext}`

  const db = supabaseAdmin()
  const { error } = await db.storage
    .from('product-images')
    .upload(path, buffer, { contentType: file.type, upsert: false })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  const { data } = db.storage.from('product-images').getPublicUrl(path)
  return NextResponse.json({ url: data.publicUrl })
}
