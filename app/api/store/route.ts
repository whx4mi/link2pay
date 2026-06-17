import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { encrypt } from '@/lib/crypto'
import { uniqueSlug } from '@/lib/store'

// Retorna a loja do usuário logado (ou null).
export async function GET() {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { data } = await supabase.from('stores').select('*').eq('owner_id', user.id).maybeSingle()
  if (!data) return NextResponse.json({ store: null })
  const { mp_access_token_enc, ...safe } = data
  return NextResponse.json({ store: { ...safe, has_mp_token: !!mp_access_token_enc } })
}

// Cria ou atualiza a loja do usuário (criptografa o token MP).
export async function POST(req: NextRequest) {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { name, whatsapp, notify_email, mp_access_token } = body
  if (!name) return NextResponse.json({ error: 'Nome da loja é obrigatório' }, { status: 400 })

  const fields: Record<string, unknown> = {
    owner_id: user.id,
    name,
    whatsapp: whatsapp || null,
    notify_email: notify_email || null
  }
  if (mp_access_token) {
    fields.mp_access_token_enc = encrypt(mp_access_token)
  }

  const { data: existing } = await supabase
    .from('stores')
    .select('id, slug')
    .eq('owner_id', user.id)
    .maybeSingle()

  if (!existing || !existing.slug) {
    fields.slug = await uniqueSlug(name)
  }

  if (existing) {
    const { error } = await supabase.from('stores').update(fields).eq('id', existing.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  } else {
    const { error } = await supabase.from('stores').insert(fields)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}
