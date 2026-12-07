import { getAdminUser, hasRole } from '@/lib/admin'
import NewManagedStore from '@/app/features/admin/NewManagedStore'
export default async function Page() {
  if (!hasRole(await getAdminUser(), 'ops')) return <main className="page"><h1>Acesso restrito</h1><p className="text-muted mt-24">Seu papel não permite cadastrar lojistas.</p><a className="module-secondary mt-24" href="/admin/lojistas">Voltar aos lojistas</a></main>
  return <NewManagedStore />
}
