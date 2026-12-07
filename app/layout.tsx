import type { Metadata } from 'next'
import './globals.css'
import SiteChrome from './components/SiteChrome'
import BackNavigation from './components/BackNavigation'

export const metadata: Metadata = {
  title: 'Link2Pay',
  description: 'Gerador de links de pagamento'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <BackNavigation>{children}</BackNavigation>
        <SiteChrome />
      </body>
    </html>
  )
}
