'use client'
import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'

const Workspace = createContext<string | null>(null)
const normalFetch: typeof fetch = (...args) => fetch(...args)
const normalHref = (path: string) => path

export function StoreWorkspace({ storeId, children }: { storeId: string; children: ReactNode }) {
  return <Workspace.Provider value={storeId}>{children}</Workspace.Provider>
}

export function useStoreWorkspace() {
  const id = useContext(Workspace)
  return useMemo(() => {
    if (!id) return { managed: false, storeFetch: normalFetch, storeHref: normalHref }
    const base = `/admin/lojistas/${encodeURIComponent(id)}/gerenciar`
    const storeFetch = (path: string, init?: RequestInit) => {
      if (!/^\/api\/(store|products(?:\/[^?]*)?|categories(?:\/[^?]*)?|storefront|coupons|orders)(\?|$)/.test(path)) throw new Error('Operação indisponível no gerenciamento da loja.')
      return fetch(`/api/admin/stores/${encodeURIComponent(id)}/manage/${path.slice(5)}`, init)
    }
    const storeHref = (path: string) => {
      const exact: Record<string, string> = { '/settings': `${base}/dados`, '/settings/identidade': `${base}/dados/identidade`, '/settings/operacao': `${base}/dados/operacao`, '/settings/pagamentos': `${base}/dados/pagamentos`, '/settings/aparencia': `${base}/aparencia`, '/settings/cupons': `${base}/cupons`, '/products': `${base}/produtos`, '/products/categorias': `${base}/categorias` }
      return exact[path] || (path.startsWith('/products/') ? `${base}/produtos/${path.slice(10)}` : path)
    }
    return { managed: true, storeFetch, storeHref }
  }, [id])
}
