'use client'
import { useState } from 'react'
import ModuleHeader, { ModuleState } from '@/app/components/platform/ModuleHeader'
import { useAdminData } from './useAdminData'
import type { Metrics } from './types'
import { money } from './format'
import { segmentLabel } from '@/lib/segments'

export default function Reports() {
  const { data, loading, error, refresh } = useAdminData<Metrics>('/api/admin/metrics')
  const [days, setDays] = useState('90')
  return <main className="page"><ModuleHeader title="Relatórios" description="Consulte os resultados das lojas e exporte os registros da plataforma." />
    <section className="card mb-24"><div className="module-section-title report-header"><h2>Exportar dados</h2><div><label htmlFor="report-period">Período de pedidos e mensalidades</label><select id="report-period" value={days} onChange={e => setDays(e.target.value)}>{['30', '90', '180', '365'].map(d => <option key={d} value={d}>Últimos {d} dias</option>)}</select></div></div><div className="report-options">{[['lojistas', 'Lojistas', 'Cadastro e situação de acesso das lojas.'], ['pedidos', 'Pedidos', 'Vendas e pagamentos no período selecionado.'], ['mensalidades', 'Mensalidades', 'Eventos de assinatura no período selecionado.']].map(([type, title, description]) => <article key={type}><h3>{title}</h3><p>{description}</p><a className="module-secondary" href={`/api/admin/export?type=${type}&days=${days}`}>Baixar CSV ↓</a></article>)}</div></section>
    <ModuleState loading={loading} error={error} retry={refresh} />{data && !error && !loading && <><div className="stat-grid"><div className="stat-card"><div className="label">Vendas pagas dos lojistas</div><div className="value">{money(data.produto.gmv)}</div></div><div className="stat-card"><div className="label">Ticket médio</div><div className="value">{money(data.produto.ticketMedio)}</div></div><div className="stat-card"><div className="label">Lojas ativas em 30 dias</div><div className="value">{data.produto.ativas30}</div></div><div className="stat-card"><div className="label">Lojas sem atividade em 30 dias</div><div className="value">{data.produto.inativas}</div></div></div><p className="text-muted mb-24">Os indicadores resumem a atividade acumulada e as janelas indicadas; o seletor acima controla as exportações.</p><div className="module-grid"><section className="card"><h2 className="mb-16">Lojas com maior volume pago</h2>{data.produto.topLojistas.length ? data.produto.topLojistas.map((s, i) => <div key={s.id} className="module-list-row"><div><a href={`/admin/lojistas/${s.id}`}>{i + 1}. {s.name}</a><p>{s.paid} pedidos pagos</p></div><strong>{money(s.revenue)}</strong></div>) : <p className="text-muted">As lojas aparecerão aqui conforme os pagamentos forem registrados.</p>}</section><section className="card"><h2 className="mb-16">Distribuição por segmento</h2>{Object.entries(data.produto.porSegmento).map(([segment, count]) => <div className="module-list-row" key={segment}><span>{segmentLabel(segment)}</span><strong>{count}</strong></div>)}{Object.keys(data.produto.porSegmento).length === 0 && <p className="text-muted">Sem lojas cadastradas.</p>}</section></div></>}
  </main>
}
