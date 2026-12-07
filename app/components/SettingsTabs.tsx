'use client'
import { usePathname } from 'next/navigation'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'

export default function SettingsTabs({ showManaged = false }: { showManaged?: boolean }) {
  const pathname = usePathname()
  const { managed, storeHref } = useStoreWorkspace()
  if (managed && !showManaged) return null
  return <nav className="settings-tabs" aria-label="Configurações da loja">
    {[['/settings', 'Dados'], ['/settings/identidade', 'Identidade'], ['/settings/operacao', 'Pedidos e entrega'], ['/settings/pagamentos', 'Pagamentos'], ...(!managed ? [['/settings/aparencia', 'Aparência'], ['/settings/cupons', 'Cupons']] : [])].map(([href, label]) => <a key={href} href={storeHref(href)} aria-current={pathname === storeHref(href) ? 'page' : undefined}>{label}</a>)}
  </nav>
}
