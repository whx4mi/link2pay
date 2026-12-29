import type { Metadata } from 'next'
import './globals.css'
import SiteChrome from './components/SiteChrome'
import BackNavigation from './components/BackNavigation'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_URL || 'https://link2pay.vercel.app'),
  title: 'Link2Pay',
  description: 'Catálogo, pedidos e cobrança para o comércio de verdade.'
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
