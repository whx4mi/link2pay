'use client'
import { useCallback, useEffect, useState } from 'react'

export function useAdminData<T>(url: string) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [key, setKey] = useState(0)
  const refresh = useCallback(() => setKey(k => k + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    fetch(url, { cache: 'no-store', signal: controller.signal }).then(async response => {
      const result = await response.json().catch(() => null)
      if (!response.ok || !result) throw new Error(result?.error || 'Não foi possível carregar os dados.')
      if (!controller.signal.aborted) setData(result)
    }).catch(e => { if (!controller.signal.aborted) setError(e instanceof TypeError ? 'Falha de conexão. Verifique sua internet e tente novamente.' : e.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [url, key])
  return { data, error, loading, refresh }
}
