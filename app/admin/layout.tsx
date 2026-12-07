import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/admin'
import AppShell from '@/app/components/platform/AppShell'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await getAdminUser()
  if (!admin) redirect('/login')
  return <AppShell area="admin" name={admin.email || 'Administração'} role={admin.role}>{children}</AppShell>
}
