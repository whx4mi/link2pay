'use client'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { isPlatformPath } from '@/lib/navigation'

export function BackButton({ fallback = '/', children = 'Voltar', onClick, disabled = false }: { fallback?: string; children?: ReactNode; onClick?: () => void; disabled?: boolean }) {
  const router = useRouter()
  return <button type="button" className="secondary back-button" disabled={disabled} onClick={onClick || (() => window.history.state?.l2pNavigation?.previous && window.history.length > 1 ? router.back() : router.push(fallback))}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7M5 12h14" /></svg>
    {children}
  </button>
}

export function backFallbackFor(path: string) {
  const managed = path.match(/^(\/admin\/lojistas\/[^/]+)\/gerenciar(\/.*)?$/)
  if (managed) return managed[2] ? `${managed[1]}/gerenciar` : managed[1]
  if (path.startsWith('/settings/')) return '/settings'
  if (path.startsWith('/orders/')) return '/orders'
  if (path.startsWith('/products/')) return '/products'
  if (path.startsWith('/dashboard/')) return '/dashboard'
  if (path.startsWith('/admin/lojistas/') && path.endsWith('/ver')) return path.slice(0, -4)
  if (path.startsWith('/admin/lojistas/')) return '/admin/lojistas'
  if (path.startsWith('/admin/')) return '/admin'
  if (path === '/admin') return '/admin/lojistas'
  if (['/settings', '/orders', '/products', '/new-order', '/assinatura'].includes(path)) return '/dashboard'
  return '/'
}

export default function BackNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/'
  const lastPath = useRef<string | null>(null)
  // Um marcador por entrada preserva o retorno em reload e no histórico do navegador.
  // Referrer externo não é usado como destino; acesso direto recebe fallback interno.
  useEffect(() => {
    const current = window.location.pathname
    const marker = window.history.state?.l2pNavigation
    if (marker?.path !== current) {
      let previous = lastPath.current
      if (!previous && document.referrer) {
        try {
          const ref = new URL(document.referrer)
          if (ref.origin === window.location.origin && ref.pathname !== current) previous = ref.pathname
        } catch { /* Referrer inválido não impede a navegação. */ }
      }
      window.history.replaceState({ ...window.history.state, l2pNavigation: { path: current, previous } }, '')
    }
    lastPath.current = current
  }, [pathname])

  const storefront = pathname.startsWith('/loja/')
  return <>
    {pathname !== '/' && !storefront && !isPlatformPath(pathname) && <nav className="back-navigation" aria-label="Retornar à página anterior"><BackButton fallback={backFallbackFor(pathname)} /></nav>}
    {children}
  </>
}
