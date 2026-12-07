'use client'
import { usePathname } from 'next/navigation'

export default function SettingsTabs() {
  const pathname = usePathname()
  return <nav className="settings-tabs" aria-label="Configurações da loja">
    {[['/settings', 'Dados da loja'], ['/settings/aparencia', 'Aparência'], ['/settings/cupons', 'Cupons']].map(([href, label]) => <a key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{label}</a>)}
  </nav>
}
