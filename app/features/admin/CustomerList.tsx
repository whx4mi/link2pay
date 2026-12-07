'use client'
import { useState } from 'react'
import ModuleHeader, { ModuleState } from '@/app/components/platform/ModuleHeader'
import { useAdminData } from './useAdminData'
import type { AdminStore } from './types'
import { accessStatus, date, money } from './format'

export default function CustomerList() {
  const { data, loading, error, refresh } = useAdminData<{ stores: AdminStore[]; can_manage: boolean }>('/api/admin/stores')
  const [query, setQuery] = useState(''), [status, setStatus] = useState('all'), [page, setPage] = useState(1)
  const stores = (data?.stores || []).filter(s => (!query.trim() || `${s.name} ${s.email} ${s.slug || ''}`.toLowerCase().includes(query.trim().toLowerCase())) && (status === 'all' || accessStatus(s).key === status))
  const pages = Math.max(1, Math.ceil(stores.length / 20)), current = Math.min(page, pages)
  return <main className="page"><ModuleHeader title="Lojistas" description="Encontre um cliente e abra sua ficha para acompanhar a loja, prestar suporte ou gerenciar o acesso." actions={data?.can_manage && <a className="module-primary" href="/admin/lojistas/novo">+ Cadastrar lojista</a>} /><ModuleState loading={loading} error={error} retry={refresh} />
    {data && !error && !loading && <><div className="module-filters"><div className="field"><label htmlFor="customer-search">Buscar lojista</label><input id="customer-search" type="search" placeholder="Nome, e-mail ou link da loja" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} /></div><div className="field"><label htmlFor="customer-status">Situação de acesso</label><select id="customer-status" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="all">Todas</option><option value="active">Acesso ativo</option><option value="inactive">Sem acesso</option><option value="suspended">Suspensas</option></select></div></div><p role="status" className="text-muted mb-16">{stores.length} {stores.length === 1 ? 'loja encontrada' : 'lojas encontradas'}</p>
      {stores.length === 0 ? <div className="card module-empty"><strong>{data.stores.length ? 'Nenhuma loja corresponde à busca' : 'Seu primeiro cliente começa aqui'}</strong><p>{data.stores.length ? 'Revise o nome ou a situação selecionada.' : 'Cadastre um lojista para iniciar a implantação.'}</p></div> : <div className="card module-table-card"><div className="module-table-wrap"><table className="module-table"><thead><tr><th>Loja e proprietário</th><th>Acesso</th><th>Pedidos</th><th className="numeric">Vendas pagas</th><th /></tr></thead><tbody>{stores.slice((current - 1) * 20, current * 20).map(s => { const access = accessStatus(s); return <tr key={s.id}><td><a href={`/admin/lojistas/${s.id}`}><strong>{s.name}</strong></a><small>{s.email}</small></td><td><span className={`badge ${access.className}`}>{access.label}</span><small>Até {date(s.pro_until)}</small></td><td>{s.orders}</td><td className="numeric">{money(s.revenue)}</td><td><a className="module-secondary" href={`/admin/lojistas/${s.id}`}>Abrir ficha →</a></td></tr> })}</tbody></table></div></div>}
      {pages > 1 && <div className="module-list-row"><button className="secondary" disabled={current === 1} onClick={() => setPage(p => p - 1)}>Anterior</button><span>Página {current} de {pages}</span><button className="secondary" disabled={current === pages} onClick={() => setPage(p => p + 1)}>Próxima</button></div>}
    </>}
  </main>
}
