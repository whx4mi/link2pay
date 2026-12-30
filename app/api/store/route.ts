import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getAdminUser } from '@/lib/admin'
import { logSubEvent } from '@/lib/subscription'
import { encrypt } from '@/lib/crypto'
import { hasAccess, uniqueSlug, slugify, trialEndISO } from '@/lib/store'
import { isStoreSegment } from '@/lib/segments'
import { parseDeliverySettings, DeliveryValidationError } from '@/lib/delivery'
import { isMissingColumnError } from '@/lib/schemaCompatibility'
import { getStoreApiContext, managedStoreId } from '@/lib/storeApiContext'

// Retorna a loja do usuário logado (ou null).
export async function GET(req: NextRequest) {
  if (managedStoreId(req) !== null) {
    const context = await getStoreApiContext(req)
    if (context.response) return context.response
    const { mp_access_token_enc, ...safe } = context.store
    return NextResponse.json({ store: { ...safe, distance_pricing_available: !!process.env.OPENROUTESERVICE_API_KEY, has_mp_token: !!mp_access_token_enc, delivery_pricing_available: Object.prototype.hasOwnProperty.call(safe, 'delivery_settings') }, is_admin: true, admin_role: context.admin!.role, managed: true }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const admin = await getAdminUser()
  const is_admin = !!admin
  const admin_role = admin?.role ?? null

  const { data } = await supabase.from('stores').select('*').eq('owner_id', user.id).maybeSingle()
  if (!data) return NextResponse.json({ store: null, is_admin, admin_role })
  const { mp_access_token_enc, ...safe } = data
  return NextResponse.json({ store: { ...safe, distance_pricing_available: !!process.env.OPENROUTESERVICE_API_KEY, has_mp_token: !!mp_access_token_enc, is_admin, delivery_pricing_available: Object.prototype.hasOwnProperty.call(data, 'delivery_settings') }, is_admin, admin_role }, { headers: { 'Cache-Control': 'no-store' } })
}

// Cria ou atualiza a loja do usuário (criptografa o token MP).
export async function POST(req: NextRequest) {
  const context = managedStoreId(req) !== null ? await getStoreApiContext(req) : null
  if (context?.response) return context.response
  const supabase = context?.db ?? await supabaseServer()
  const user = context ? { id: context.store.owner_id } : (await supabase.auth.getUser()).data.user
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const {
    name, whatsapp, notify_email, mp_access_token, slug,
    segment, logo_url, cover_url, accent_color,
    selfservice_enabled, pay_on_delivery_enabled, open_amount_enabled, open_amount_label,
    business_hours,
    delivery_settings,
  } = body
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > 120)) return NextResponse.json({ error: 'Informe um nome válido para a loja (até 120 caracteres).' }, { status: 400 })
  if (segment !== undefined && !isStoreSegment(segment)) {
    return NextResponse.json({ error: 'Segmento inválido. Escolha uma das opções disponíveis.' }, { status: 400 })
  }

  const fields: Record<string, unknown> = { owner_id: user.id }
  if (name !== undefined) fields.name = name.trim()
  if (whatsapp !== undefined) fields.whatsapp = whatsapp || null
  if (notify_email !== undefined) fields.notify_email = notify_email || null
  if (delivery_settings !== undefined) {
    try {
      const delivery = parseDeliverySettings(delivery_settings)
      if (delivery.enabled && delivery.distance?.enabled && !process.env.OPENROUTESERVICE_API_KEY) return NextResponse.json({ error: 'O cálculo por distância aguarda ativação pela equipe. Configure taxas por bairro ou mantenha a retirada.' }, { status: 503 })
      fields.delivery_settings = delivery
    }
    catch (error) {
      if (error instanceof DeliveryValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
      throw error
    }
  }
  if (mp_access_token) {
    fields.mp_access_token_enc = encrypt(mp_access_token)
  }

  // Segmento (validado contra a lista permitida).
  if (isStoreSegment(segment)) {
    fields.segment = segment
  }

  // Identidade da vitrine.
  if (logo_url !== undefined) fields.logo_url = logo_url || null
  if (cover_url !== undefined) fields.cover_url = cover_url || null
  if (accent_color !== undefined) {
    const c = String(accent_color || '').trim()
    fields.accent_color = /^#[0-9a-fA-F]{6}$/.test(c) ? c : null
  }

  // Configurações de pedido na vitrine.
  if (selfservice_enabled !== undefined) fields.selfservice_enabled = !!selfservice_enabled
  if (pay_on_delivery_enabled !== undefined) fields.pay_on_delivery_enabled = !!pay_on_delivery_enabled
  if (open_amount_enabled !== undefined) fields.open_amount_enabled = !!open_amount_enabled
  if (open_amount_label !== undefined) {
    fields.open_amount_label = open_amount_label ? String(open_amount_label).slice(0, 60) : null
  }
  if (business_hours !== undefined) {
    fields.business_hours = business_hours && typeof business_hours === 'object' ? business_hours : null
  }

  const { data: ownStore, error: lookupError } = context ? { data: context.store, error: null } : await supabase
    .from('stores')
    .select('id, slug, plan, pro_until, suspended')
    .eq('owner_id', user.id)
    .maybeSingle()

  if (lookupError) return NextResponse.json({ error: 'Não foi possível carregar a loja.' }, { status: 503 })
  const existing = ownStore
  if (!existing && !name) return NextResponse.json({ error: 'Nome da loja é obrigatório' }, { status: 400 })

  if (existing && !context?.admin && !hasAccess(existing)) {
    return NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 })
  }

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
    if (isMissingColumnError(error, ['delivery_settings'])) return NextResponse.json({ error: 'As configurações de frete aguardam atualização. Fale com o suporte.', code: 'DELIVERY_UPDATE_REQUIRED' }, { status: 503 })
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  } else {
    // Nova loja entra com período de teste de 60 dias (acesso completo).
    const { data: created, error } = await supabase
      .from('stores')
      .insert({ ...fields, plan: 'pro', pro_until: trialEndISO() })
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    if (created?.id) await logSubEvent(created.id, 'trial_started')
  }
  return NextResponse.json({ ok: true })
}
