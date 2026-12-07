'use client'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams, usePathname } from 'next/navigation'
import { StoreWorkspace } from '@/app/components/StoreWorkspace'

export default function ManagementLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>()
  const pathname = usePathname()
  const [store, setStore] = useState<{ id: string; name: string; slug: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setError(''); setStore(null)
    fetch(`/api/admin/stores/${id}/manage/store`, { cache: 'no-store', signal: controller.signal }).then(async r => {
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'Não foi possível abrir o gerenciamento.')
      if (!controller.signal.aborted) setStore(data.store)
    }).catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [id])
  const base = `/admin/lojistas/${id}/gerenciar`
  if (error) return <main className="page"><p role="alert" className="error-msg">{error}</p><a href="/admin">Retornar ao Admin</a></main>
  if (store?.id !== id) return <p className="page" role="status">Abrindo loja...</p>
  return <StoreWorkspace storeId={id}><div key={id}>
    <aside className="management-banner"><div><strong>Gerenciando: {store.name}</strong><p>Atendimento pelo Admin · alterações nesta loja são registradas.</p></div><a href={`/admin/lojistas/${id}`}>Sair do gerenciamento →</a></aside>
    <nav className="management-tabs" aria-label="Gerenciamento da loja">{[['', 'Implantação'], ['/dados', 'Dados da loja'], ['/produtos', 'Catálogo'], ['/aparencia', 'Aparência'], ['/cupons', 'Cupons'], ['/pedidos', 'Pedidos']].map(([path, title]) => <a key={path} href={base + path} aria-current={pathname === base + path ? 'page' : undefined}>{title}</a>)}<a href={`/loja/${store.slug}`} target="_blank" rel="noreferrer">Abrir vitrine ↗</a></nav>
    {children}
  </div></StoreWorkspace>
}
