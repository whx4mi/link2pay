'use client'
// Elementos globais do site: botão flutuante de suporte (WhatsApp) + rodapé.
// O botão de suporte NÃO aparece nas páginas voltadas ao cliente final do lojista
// (vitrine /loja e página de pedido /p). Vitrines usam a identidade do lojista.
import { usePathname } from 'next/navigation'
import { isPlatformPath } from '@/lib/navigation'

const SUPPORT_WHATSAPP = '5545998355905' // (45) 99835-5905

export default function SiteChrome() {
  const pathname = usePathname() || ''
  // Páginas do cliente final (não devem ver o suporte da plataforma).
  const isCustomerPage = pathname.startsWith('/loja') || pathname.startsWith('/p/')
  if (pathname === '/' || pathname === '/loja' || pathname.startsWith('/loja/') || isPlatformPath(pathname)) return null

  const year = new Date().getFullYear()
  const waSupport = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Olá! Preciso de ajuda com o Link2Pay.')}`
  const waReport = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Olá! Quero reportar um erro/bug no Link2Pay:')}`

  return (
    <>
      {!isCustomerPage && (
        <a
          href={waSupport}
          target="_blank"
          rel="noreferrer"
          aria-label="Suporte no WhatsApp"
          title="Falar com o suporte no WhatsApp"
          style={{
            position: 'fixed', right: 20, bottom: 20, zIndex: 60,
            width: 56, height: 56, borderRadius: '50%', background: '#25D366',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
            <path d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.91-7.02zM12.04 20.15h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23a8.2 8.2 0 0 1 5.83 2.42 8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43-.14-.01-.31-.01-.48-.01-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" />
          </svg>
        </a>
      )}

      <footer
        style={{
          textAlign: 'center', padding: '28px 16px 40px', marginTop: 24,
          borderTop: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.8,
        }}
      >
        <div>
          © {year} <strong style={{ color: 'var(--text)' }}>Techvel Consulting</strong>. Todos os direitos reservados.
        </div>
        <div style={{ marginTop: 4 }}>
          <a href="/documentacao">Documentação</a>
          {' · '}
          <a href={waReport} target="_blank" rel="noreferrer">Reportar um erro</a>
          {' · '}
          Link<span style={{ color: 'var(--accent)' }}>2</span>Pay
        </div>
      </footer>
    </>
  )
}
