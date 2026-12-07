import type { ReactNode } from 'react'
export default function ModuleHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <div className="module-header"><div><h1>{title}</h1><p>{description}</p></div>{actions && <div className="module-actions">{actions}</div>}</div>
}
export function ModuleState({ loading, error, retry }: { loading: boolean; error: string; retry: () => void }) {
  if (loading) return <p className="module-empty" role="status">Carregando informações...</p>
  if (error) return <div className="module-alert" role="alert"><p>{error}</p><button className="secondary" style={{ marginTop: 12 }} onClick={retry}>Tentar novamente</button></div>
  return null
}
