import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { encrypt } from '@/lib/crypto'
import { uniqueSlug, slugify, trialEndISO } from '@/lib/store'

// Retorna a loja do usuário logado (ou null).
export async function GET() {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
  const is_admin = !!user.email && admins.includes(user.email.toLowerCase())

  const { data } = await supabase.from('stores').select('*').eq('owner_id', user.id).maybeSingle()
  if (!data) return NextResponse.json({ store: null, is_admin })
  const { mp_access_token_enc, ...safe } = data
  return NextResponse.json({ store: { ...safe, has_mp_token: !!mp_access_token_enc, is_admin } })
}

// Cria ou atualiza a loja do usuário (criptografa o token MP).
export async function POST(req: NextRequest) {
  const supabase = supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { name, whatsapp, notify_email, mp_access_token, slug } = body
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

  // Slug escolhido pelo lojista (editável). Normaliza e garante unicidade.
  if (typeof slug === 'string' && slug.trim()) {
    const candidate = slugify(slug)
    if (candidate.length < 3) {
      return NextResponse.json({ error: 'O link precisa ter ao menos 3 caracteres (letras, números e hífen).' }, { status: 400 })
    }
    if (candidate !== existing?.slug) {
      const { data: taken } = await supabaseAdmin()
        .from('stores')
        .select('id')
        .eq('slug', candidate)
        .maybeSingle()
      if (taken && taken.id !== existing?.id) {
        return NextResponse.json({ error: 'Esse link já está em uso por outra loja. Escolha outro.' }, { status: 409 })
      }
      fields.slug = candidate
    }
  } else if (!existing || !existing.slug) {
    fields.slug = await uniqueSlug(name)
  }

  if (existing) {
    const { error } = await supabase.from('stores').update(fields).eq('id', existing.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  } else {
    // Nova loja entra com período de teste de 60 dias (acesso completo).
    const { error } = await supabase
      .from('stores')
      .insert({ ...fields, plan: 'pro', pro_until: trialEndISO() })
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}
