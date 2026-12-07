import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { auditManagement, STORE_UUID } from '@/lib/storeApiContext'
import { hasAccess } from '@/lib/store'
import { ManagedOnboardingError, parseServiceProfile } from '@/lib/managedOnboarding'

export const dynamic = 'force-dynamic'

async function load(id: string) {
  const admin = await getAdminUser()
  if (!hasRole(admin, 'ops')) return { response: NextResponse.json({ error: 'Seu papel não permite gerenciar lojas.' }, { status: 403 }) } as const
  if (!STORE_UUID.test(id)) return { response: NextResponse.json({ error: 'Loja inválida.' }, { status: 400 }) } as const
  const db = supabaseAdmin()
  const [store, profile] = await Promise.all([
    db.from('stores').select('id, owner_id, name, slug, plan, pro_until, suspended, logo_url, selfservice_enabled, pay_on_delivery_enabled, mp_access_token_enc').eq('id', id).maybeSingle(),
    db.from('store_service_profiles').select('*').eq('store_id', id).maybeSingle(),
  ])
  if (store.error || profile.error) return { response: NextResponse.json({ error: 'Não foi possível carregar o serviço. Verifique a migração 016.' }, { status: 503 }) } as const
  if (!store.data) return { response: NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 }) } as const
  const user = await db.auth.admin.getUserById(store.data.owner_id)
  if (user.error || !user.data.user?.email) return { response: NextResponse.json({ error: 'Não foi possível carregar o proprietário da loja.' }, { status: 503 }) } as const
  return { admin: admin!, db, store: store.data, profile: profile.data, user: user.data.user } as const
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await load(id)
  if (context.response) return context.response
  const products = await context.db.from('products').select('id', { count: 'exact', head: true }).eq('store_id', id).eq('active', true)
  if (products.error) return NextResponse.json({ error: 'Não foi possível conferir o catálogo.' }, { status: 503 })
  const { mp_access_token_enc, owner_id, ...store } = context.store
  return NextResponse.json({
    store: { ...store, has_mp_token: !!mp_access_token_enc }, email: context.user.email,
    account_activated: !!context.user.email_confirmed_at,
    profile: context.profile ?? { package: 'setup', setup_fee: 0, support_monthly_fee: 0, notes: '', status: 'preparing', invited_at: null, delivered_at: null },
    checklist: { products: products.count ?? 0, checkout_enabled: !!store.selfservice_enabled, payment_configured: !!mp_access_token_enc || !!store.pay_on_delivery_enabled, access_active: hasAccess(store) },
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const context = await load(id)
  if (context.response) return context.response
  const body = await req.json().catch(() => null)
  if (!body || !['save', 'deliver', 'invite'].includes(body.action)) return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  const { db, admin, store, user, profile } = context
  let fields: Record<string, unknown>
  if (body.action === 'save') {
    try { fields = parseServiceProfile(body) }
    catch (e) { return NextResponse.json({ error: e instanceof ManagedOnboardingError ? e.message : 'Serviço inválido.' }, { status: 400 }) }
  } else {
    const base = process.env.NEXT_PUBLIC_URL
    let redirectTo: string
    try {
      const url = new URL('/definir-senha', base)
      if (!['https:', 'http:'].includes(url.protocol) || (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))) throw new Error()
      redirectTo = url.toString()
    } catch { return NextResponse.json({ error: 'Configure a URL pública para enviar o convite.' }, { status: 503 }) }
    if (body.action === 'deliver') {
      const products = await db.from('products').select('id', { count: 'exact', head: true }).eq('store_id', id).eq('active', true)
      if (products.error) return NextResponse.json({ error: 'Não foi possível conferir o catálogo.' }, { status: 503 })
      if (!hasAccess(store) || !products.count || !store.selfservice_enabled || (!store.mp_access_token_enc && !store.pay_on_delivery_enabled)) return NextResponse.json({ error: 'Antes de entregar, confira acesso ativo, produtos, pedidos online e uma forma de pagamento nas configurações.' }, { status: 400 })
    }
    try { await auditManagement(admin, id, 'customer_access_requested', { mode: user.email_confirmed_at ? 'recovery' : 'invite', deliver: body.action === 'deliver' }) }
    catch { return NextResponse.json({ error: 'A auditoria está indisponível. Nenhum convite foi enviado.' }, { status: 503 }) }
    // O provedor envia o link diretamente ao proprietário. Tokens não voltam ao Admin.
    const sent = user.email_confirmed_at
      ? await db.auth.resetPasswordForEmail(user.email!, { redirectTo })
      : await db.auth.admin.inviteUserByEmail(user.email!, { redirectTo })
    if (sent.error) return NextResponse.json({ error: 'Não foi possível enviar o acesso. Verifique o SMTP e as URLs permitidas no Supabase.' }, { status: 502 })
    fields = { invited_at: new Date().toISOString(), ...(body.action === 'deliver' ? { status: 'delivered', delivered_at: profile?.delivered_at ?? new Date().toISOString() } : {}) }
  }
  if (body.action === 'save') {
    try { await auditManagement(admin, id, 'service_update_requested') }
    catch { return NextResponse.json({ error: 'A auditoria está indisponível.' }, { status: 503 }) }
  }
  const patch = { ...fields, updated_at: new Date().toISOString() }
  const result = profile
    ? await db.from('store_service_profiles').update(patch).eq('store_id', id)
    : await db.from('store_service_profiles').insert({ ...patch, store_id: id, created_by: admin.id })
  if (result.error) return NextResponse.json(body.action === 'save' ? { error: 'Não foi possível salvar o serviço.' } : { ok: true, warning: 'O acesso foi enviado, mas o registro da entrega não foi salvo. Atualize a ficha antes de reenviar.' }, { status: body.action === 'save' ? 503 : 200 })
  try { await auditManagement(admin, id, body.action === 'save' ? 'service_updated' : 'customer_access_sent', { delivered: body.action === 'deliver' }) }
  catch { console.error('[managed-service] intenção registrada, resultado pendente', { store: id }) }
  return NextResponse.json({ ok: true })
}
