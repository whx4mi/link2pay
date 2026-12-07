import { NextResponse } from 'next/server'
import { getCurrentStore, hasAccess, type Store } from '@/lib/store'
import { getAdminUser, hasRole, type AdminUser } from '@/lib/admin'
import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'

export const STORE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export function managedStoreId(req?: Request): string | null {
  return req?.url ? new URL(req.url).pathname.match(/^\/api\/admin\/stores\/([^/]+)\/manage(?:\/|$)/)?.[1] ?? null : null
}

type Context = { store: Store; db: SupabaseClient; admin: AdminUser | null; response?: never } | { response: NextResponse; store?: never; db?: never; admin?: never }

// Gerenciamento usa URL explícita por loja, sem cookies de impersonação ou troca de usuário.
// Cada handler revalida o administrador; requisições comuns continuam na sessão e RLS.
export async function getStoreApiContext(req?: Request): Promise<Context> {
  const target = managedStoreId(req)
  if (target !== null) {
    const admin = await getAdminUser()
    if (!hasRole(admin, 'ops')) return { response: NextResponse.json({ error: 'Seu papel não permite gerenciar lojas.' }, { status: 403 }) }
    if (!STORE_UUID.test(target)) return { response: NextResponse.json({ error: 'Loja inválida.' }, { status: 400 }) }
    const db = supabaseAdmin()
    const { data, error } = await db.from('stores').select('*').eq('id', target).maybeSingle()
    if (error) return { response: NextResponse.json({ error: 'Não foi possível carregar a loja.' }, { status: 503 }) }
    if (!data) return { response: NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 }) }
    return { store: data as Store, db, admin }
  }
  const store = await getCurrentStore()
  if (!store) return { response: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) }
  if (!hasAccess(store)) return { response: NextResponse.json({ error: 'Acesso da loja inativo' }, { status: 403 }) }
  return { store, db: await supabaseServer(), admin: null }
}

export async function auditManagement(admin: AdminUser, storeId: string | null, action: string, meta: Record<string, unknown> = {}) {
  const { error } = await supabaseAdmin().from('admin_audit_log').insert({ admin_id: admin.id, admin_email: admin.email, action, target_store: storeId, meta })
  if (error) throw new Error('Não foi possível registrar a operação administrativa.')
}

export async function validateProductCategory(db: SupabaseClient, storeId: string, value: unknown) {
  if (typeof value !== 'string' || !STORE_UUID.test(value)) return NextResponse.json({ error: 'Categoria inválida.' }, { status: 400 })
  const { data, error } = await db.from('categories').select('id').eq('store_id', storeId).eq('id', value).maybeSingle()
  if (error) return NextResponse.json({ error: 'Não foi possível validar a categoria.' }, { status: 503 })
  if (!data) return NextResponse.json({ error: 'A categoria não pertence a esta loja.' }, { status: 400 })
  return null
}
