import type { Metadata } from 'next'
import Landing from './components/marketing/Landing'

export const metadata: Metadata = {
  title: 'Link2Pay — Sua conveniência conectada',
  description: 'Vitrine própria, estoque compartilhado e pedidos organizados para sua conveniência. Teste por 60 dias. Depois, R$ 29,90/mês, sem comissão do Link2Pay.',
  openGraph: { title: 'Seu próximo pedido começa com um link. | Link2Pay', description: 'Catálogo, estoque e pedidos para o comércio de verdade. R$ 29,90/mês após 60 dias grátis.', type: 'website', locale: 'pt_BR', images: [{ url: '/images/link2pay-brand-reference.png', width: 1408, height: 768, alt: 'Link2Pay' }] },
}

export default function Home() {
  return <Landing />
}
