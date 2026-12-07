import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole } from '@/lib/admin'
import { auditManagement } from '@/lib/storeApiContext'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { trialEndISO } from '@/lib/store'
import { ManagedOnboardingError, parseManagedCustomer } from '@/lib/managedOnboarding'

export const dynamic = 'force-dynamic'
export async function POST(req: NextRequest) {
  const admin = await getAdminUser()
  if (!hasRole(admin, 'ops')) return NextResponse.json({ error: 'Seu papel não permite cadastrar lojistas.' }, { status: 403 })
  let input
  try { input = parseManagedCustomer(await req.json().catch(() => null)) }
  catch (e) { return NextResponse.json({ error: e instanceof ManagedOnboardingError ? e.message : 'Cadastro inválido.' }, { status: 400 }) }
  const db = supabaseAdmin()
  const readiness = await db.from('store_service_profiles').select('store_id', { head: true }).limit(0)
  if (readiness.error) return NextResponse.json({ error: 'O cadastro assistido aguarda ativação. Verifique a migração 016.' }, { status: 503 })
  const { data: taken, error: lookup } = await db.from('stores').select('id').eq('slug', input.slug).maybeSingle()
  if (lookup) return NextResponse.json({ error: 'Não foi possível conferir o link da loja.' }, { status: 503 })
  if (taken) return NextResponse.json({ error: 'Esse link já está em uso.' }, { status: 409 })
  try { await auditManagement(admin!, null, 'managed_store_requested', { slug: input.slug }) }
  catch { return NextResponse.json({ error: 'A auditoria está indisponível. Tente novamente.' }, { status: 503 }) }
  // E-mail não confirmado e sem senha conhecida pelo operador. Nenhum convite é enviado agora.
  const { data: auth, error: authError } = await db.auth.admin.createUser({ email: input.email, email_confirm: false, app_metadata: { link2pay_managed: true } })
  if (authError || !auth.user) return NextResponse.json({ error: authError?.code === 'email_exists' || authError?.code === 'email_already_exists' ? 'Este e-mail já tem uma conta. Gerencie a loja existente ou peça ao lojista para concluir seu cadastro.' : 'Não foi possível criar a conta do lojista. Verifique o e-mail e tente novamente.' }, { status: authError?.status === 422 ? 409 : 503 })
  const ownerId = auth.user.id
  const result = await db.rpc('provision_managed_store', {
    p_owner_id: ownerId, p_admin_id: admin!.id, p_admin_email: admin!.email,
    p_name: input.name, p_slug: input.slug, p_segment: input.segment, p_whatsapp: input.whatsapp,
    p_package: input.package, p_setup_fee: input.setup_fee, p_support_monthly_fee: input.support_monthly_fee, p_notes: input.notes, p_trial_until: trialEndISO(),
  })
  if (result.error || typeof result.data !== 'string') {
    // Só remove a conta recém-criada nesta requisição; contas preexistentes nunca são reutilizadas.
    const cleanup = await db.auth.admin.deleteUser(ownerId)
    if (cleanup.error) {
      console.error('[admin-onboarding] compensação pendente', { ownerId })
      return NextResponse.json({ error: 'O cadastro da loja falhou e a conta ficou pendente. Consulte o suporte antes de tentar novamente.' }, { status: 503 })
    }
    return NextResponse.json({ error: result.error?.code === '23505' ? 'O link ou a conta já foi cadastrado. Atualize a lista.' : 'Não foi possível criar a loja. Verifique a migração 016 e seu papel administrativo.' }, { status: result.error?.code === '23505' ? 409 : 503 })
  }
  return NextResponse.json({ id: result.data, invited: false }, { status: 201 })
}
