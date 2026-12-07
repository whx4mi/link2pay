import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/admin'
import { supabaseServer } from '@/lib/supabase/server'
import AppShell from './AppShell'

export default async function MerchantLayout({ children }: { children: ReactNode }) {
  const db = await supabaseServer()
  const [{ data: { user } }, admin] = await Promise.all([db.auth.getUser(), getAdminUser()])
  if (!user) redirect('/login')
  const { data: store, error } = await db.from('stores').select('name, slug').eq('owner_id', user.id).maybeSingle()
  if (error) return <AppShell area="merchant" name="Minha loja" role={admin?.role}><div className="page"><div className="module-alert" role="alert">Não foi possível carregar sua loja. <a href="/dashboard">Tentar novamente</a></div></div></AppShell>
  if (!store) redirect('/onboarding')
  return <AppShell area="merchant" name={store.name} slug={store.slug} role={admin?.role}>{children}</AppShell>
}
