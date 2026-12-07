import { getAdminUser, hasRole } from '@/lib/admin'
import Implementations from '@/app/features/admin/Implementations'
export default async function Page() {
  if (!hasRole(await getAdminUser(), 'ops')) return <main className="page"><h1>Acesso restrito</h1><p className="text-muted mt-24">Seu papel permite consultar lojas pelo módulo Lojistas.</p><a className="module-secondary mt-24" href="/admin/lojistas">Abrir lojistas</a></main>
  return <Implementations />
}
