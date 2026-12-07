'use client'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ADMIN_NAVIGATION, MERCHANT_NAVIGATION, activeNavigation } from '@/lib/navigation'
import { BackButton, backFallbackFor } from '@/app/components/BackNavigation'
import NavigationIcon from './NavigationIcon'
import './shell.css'

export default function AppShell({ area, name, role, slug, children }: { area: 'admin' | 'merchant'; name: string; role?: string; slug?: string | null; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false), [signingOut, setSigningOut] = useState(false), [error, setError] = useState('')
  const nav = useRef<HTMLElement>(null), menuButton = useRef<HTMLButtonElement>(null)
  const items = (area === 'admin' ? ADMIN_NAVIGATION : MERCHANT_NAVIGATION).filter(i => !i.roles || (role && i.roles.includes(role)))
  const current = activeNavigation(pathname, items)
  const groups = Array.from(new Set(items.map(i => i.group)))
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 960px)')
    const resize = () => { if (!media.matches) setOpen(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    if (!open) return
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    nav.current?.querySelector<HTMLElement>('a')?.focus()
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') { setOpen(false); menuButton.current?.focus() }
      if (e.key !== 'Tab') return
      const links = nav.current?.querySelectorAll<HTMLElement>('a, button:not(:disabled)')
      if (!links?.length) return
      if (e.shiftKey && document.activeElement === links[0]) { e.preventDefault(); links[links.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === links[links.length - 1]) { e.preventDefault(); links[0].focus() }
    }
    document.addEventListener('keydown', key)
    return () => { document.body.style.overflow = old; document.removeEventListener('keydown', key); menuButton.current?.focus() }
  }, [open])
  async function logout() {
    setSigningOut(true); setError('')
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' })
      if (!res.ok) throw new Error('Não foi possível sair. Tente novamente.')
      router.push('/login'); router.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão.'); setSigningOut(false) }
  }
  return <div className={`app-shell ${open ? 'menu-open' : ''}`}>
    <a className="skip-link" href="#module-content">Ir para o conteúdo</a>
    {open && <button className="shell-backdrop" aria-label="Fechar menu" onClick={() => { setOpen(false); menuButton.current?.focus() }} tabIndex={-1} />}
    <aside ref={nav} id="platform-navigation" className="shell-sidebar" role={open ? 'dialog' : undefined} aria-modal={open || undefined} aria-label={area === 'admin' ? 'Menu administrativo' : 'Menu da loja'}>
      <Link prefetch={false} className="shell-brand" href={area === 'admin' ? '/admin' : '/dashboard'}><span className="brand-symbol">L<span>2</span></span><span>Link<span>2</span>Pay<small>{area === 'admin' ? 'Console administrativo' : 'Painel da loja'}</small></span></Link>
      <button className="shell-close" onClick={() => { setOpen(false); menuButton.current?.focus() }} aria-label="Fechar navegação">×</button>
      <nav className="shell-nav" aria-label="Módulos">{groups.map(group => <div key={group} className="shell-nav-group"><p>{group}</p>{items.filter(i => i.group === group).map(item => <Link prefetch={false} key={item.href} href={item.href} aria-current={current?.href === item.href ? 'page' : undefined}><NavigationIcon name={item.icon} /><span>{item.label}</span>{current?.href === item.href && <span className="nav-active-dot" />}</Link>)}</div>)}</nav>
      <div className="shell-help"><span className="shell-help-label">Precisa de ajuda?</span><a href="/documentacao">Central de ajuda ↗</a><a href="https://wa.me/5545998355905?text=Ol%C3%A1!%20Preciso%20de%20ajuda%20com%20o%20Link2Pay." target="_blank" rel="noreferrer">Falar com o suporte ↗</a></div>
      <div className="shell-context"><span className="context-dot" /><span>{area === 'admin' ? 'Administração da plataforma' : name}</span></div>
    </aside>
    <div className="shell-workspace" inert={open}>
      <header className="shell-header"><div className="shell-header-left"><button ref={menuButton} className="shell-menu-button" aria-label="Abrir menu" aria-expanded={open} aria-controls="platform-navigation" onClick={() => setOpen(v => !v)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg></button><BackButton fallback={backFallbackFor(pathname)} /><div className="shell-breadcrumb"><span>{area === 'admin' ? 'Administração' : 'Minha loja'}</span><span aria-hidden="true">/</span><strong>{current?.label || 'Painel'}</strong></div></div>
        <details className="shell-account"><summary aria-label="Abrir menu da conta"><span className="shell-avatar">{area === 'admin' ? 'AD' : name.slice(0, 2).toUpperCase()}</span><span className="shell-account-name">{area === 'admin' ? role === 'owner' ? 'Administrador principal' : role === 'ops' ? 'Operação' : 'Suporte' : name}<small>{area === 'admin' ? 'Conta administrativa' : 'Conta do lojista'}</small></span><span aria-hidden="true">⌄</span></summary><div className="shell-account-panel"><p>{name}</p>{area === 'merchant' && slug && <a href={`/loja/${slug}`} target="_blank" rel="noreferrer">Abrir minha vitrine ↗</a>}{area === 'merchant' && role && <a href="/admin">Console administrativo</a>}{area === 'admin' && <a href="/dashboard">Painel da minha loja</a>}<button disabled={signingOut} onClick={logout}>{signingOut ? 'Saindo...' : 'Sair da conta'}</button>{error && <p role="alert">{error}</p>}</div></details>
      </header>
      <div id="module-content" className="shell-content" tabIndex={-1}>{children}</div>
      <footer className="shell-footer"><span>Link2Pay · Techvel Consulting</span><span>Gestão para o seu negócio</span></footer>
    </div>
  </div>
}
