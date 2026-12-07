import { NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { MONTHLY_PRICE_BRL, TRIAL_DAYS } from '@/lib/store'
import { isMissingTableError } from '@/lib/schemaCompatibility'

export const dynamic = 'force-dynamic'

const DAY = 86400000

type StoreRow = {
  id: string; name: string; slug: string | null; plan: string
  pro_until: string | null; suspended: boolean; segment: string | null
  created_at: string; mp_subscription_id: string | null; mp_access_token_enc: string | null
  selfservice_enabled: boolean | null; pay_on_delivery_enabled: boolean | null; open_amount_enabled: boolean | null
}

// Classifica o acesso de uma loja num instante.
function classify(s: StoreRow, now: number): 'assinante' | 'trial' | 'expirada' | 'suspensa' {
  if (s.suspended) return 'suspensa'
  const active = s.plan === 'pro' && (!s.pro_until || new Date(s.pro_until).getTime() > now)
  if (!active) return 'expirada'
  return s.mp_subscription_id ? 'assinante' : 'trial'
}

export async function GET() {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const now = Date.now()

  const [storeResult, orderResult, eventResult] = await Promise.all([
    db.from('stores').select('id, name, slug, plan, pro_until, suspended, segment, created_at, mp_subscription_id, mp_access_token_enc, selfservice_enabled, pay_on_delivery_enabled, open_amount_enabled'),
    db.from('orders').select('store_id, status, total, created_at, source'),
    db.from('subscription_events').select('type, amount, created_at').gte('created_at', new Date(now - 190 * DAY).toISOString()),
  ])
  if (storeResult.error || orderResult.error || eventResult.error) {
    for (const [table, error] of [['stores', storeResult.error], ['orders', orderResult.error], ['subscription_events', eventResult.error]] as const) {
      if (error) console.error('[admin.metrics] Consulta indisponível', { table, code: error.code })
    }
    if (!storeResult.error && !orderResult.error && isMissingTableError(eventResult.error, 'subscription_events')) {
      return NextResponse.json({ error: 'O histórico de assinaturas ainda não foi ativado no banco de dados. Aplique a migração 009 no Supabase para carregar os indicadores.', code: 'ADMIN_SCHEMA_PENDING', migration: '009' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Não foi possível carregar os indicadores. Tente novamente.', code: 'ADMIN_DATA_UNAVAILABLE' }, { status: 503 })
  }
  const stores = (storeResult.data ?? []) as StoreRow[]
  const orders = orderResult.data ?? []
  const subEv = eventResult.data ?? []

  // ---- Bloco A: negócio (mensalidades) ----
  const buckets = { assinante: 0, trial: 0, expirada: 0, suspensa: 0 }
  for (const s of stores) buckets[classify(s, now)]++

  const mrr = buckets.assinante * MONTHLY_PRICE_BRL

  const novos7 = stores.filter(s => now - new Date(s.created_at).getTime() <= 7 * DAY).length
  const novos30 = stores.filter(s => now - new Date(s.created_at).getTime() <= 30 * DAY).length

  // Trials vencendo (loja em trial cujo pro_until cai nos próximos 7/14 dias).
  const vencendo = stores
    .filter(s => classify(s, now) === 'trial' && s.pro_until)
    .map(s => ({ id: s.id, name: s.name, pro_until: s.pro_until!, dias: Math.ceil((new Date(s.pro_until!).getTime() - now) / DAY) }))
    .filter(v => v.dias >= 0 && v.dias <= 14)
    .sort((a, b) => a.dias - b.dias)
  const vencendo7 = vencendo.filter(v => v.dias <= 7).length

  // Conversão trial→pago: entre as lojas cujo trial já terminou (criadas há mais de TRIAL_DAYS).
  const elegiveis = stores.filter(s => now - new Date(s.created_at).getTime() > TRIAL_DAYS * DAY)
  const convertidas = elegiveis.filter(s => classify(s, now) === 'assinante').length
  const conversao = elegiveis.length ? convertidas / elegiveis.length : null

  // ---- Bloco B: saúde do produto ----
  const agg = new Map<string, { count: number; paid: number; revenue: number; last: number }>()
  let gmv = 0, pedidosPagos = 0
  const bySource: Record<string, number> = {}
  for (const o of orders) {
    if (!o.store_id) continue
    const a = agg.get(o.store_id) || { count: 0, paid: 0, revenue: 0, last: 0 }
    a.count++
    const t = new Date(o.created_at).getTime()
    if (t > a.last) a.last = t
    if (o.status === 'paid') { a.paid++; a.revenue += Number(o.total) || 0; gmv += Number(o.total) || 0; pedidosPagos++ }
    agg.set(o.store_id, a)
    const src = o.source || 'manual'
    bySource[src] = (bySource[src] || 0) + 1
  }
  const ticketMedio = pedidosPagos ? gmv / pedidosPagos : 0
  const pedidos30 = orders.filter(o => now - new Date(o.created_at).getTime() <= 30 * DAY).length

  const nomeById = new Map(stores.map(s => [s.id, s.name]))
  const ativas7 = Array.from(agg.values()).filter(a => now - a.last <= 7 * DAY).length
  const ativas30 = Array.from(agg.values()).filter(a => now - a.last <= 30 * DAY).length
  const inativas = stores.length - ativas30

  const topLojistas = Array.from(agg.entries())
    .map(([id, a]) => ({ id, name: nomeById.get(id) || '—', revenue: a.revenue, paid: a.paid }))
    .filter(t => t.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  const porSegmento: Record<string, number> = {}
  for (const s of stores) { const seg = s.segment || 'outros'; porSegmento[seg] = (porSegmento[seg] || 0) + 1 }

  const adocao = {
    selfservice: stores.filter(s => s.selfservice_enabled).length,
    pay_on_delivery: stores.filter(s => s.pay_on_delivery_enabled).length,
    open_amount: stores.filter(s => s.open_amount_enabled).length,
  }

  // ---- Fluxo de assinatura (baseado em eventos) ----
  const CHURN = new Set(['expired', 'cancelled', 'access_revoked'])
  const inWindow = (iso: string, days: number) => now - new Date(iso).getTime() <= days * DAY
  const novosAssin30 = subEv.filter(e => e.type === 'subscribed' && inWindow(e.created_at, 30)).length
  const renov30 = subEv.filter(e => e.type === 'renewed' && inWindow(e.created_at, 30)).length
  const churn30 = subEv.filter(e => CHURN.has(e.type) && inWindow(e.created_at, 30)).length
  const churnRate = buckets.assinante + churn30 > 0 ? churn30 / (buckets.assinante + churn30) : null

  // Série dos últimos 6 meses (novos assinantes vs churn), do mais antigo ao atual.
  const serie: { mes: string; novos: number; churn: number }[] = []
  const base = new Date(now)
  for (let i = 5; i >= 0; i--) {
    const d0 = new Date(base.getFullYear(), base.getMonth() - i, 1)
    const d1 = new Date(base.getFullYear(), base.getMonth() - i + 1, 1)
    const ini = d0.getTime(), fim = d1.getTime()
    const inMes = (iso: string) => { const t = new Date(iso).getTime(); return t >= ini && t < fim }
    serie.push({
      mes: d0.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
      novos: subEv.filter(e => e.type === 'subscribed' && inMes(e.created_at)).length,
      churn: subEv.filter(e => CHURN.has(e.type) && inMes(e.created_at)).length,
    })
  }

  // ---- Operacional ----
  const semToken = stores.filter(s => !s.mp_access_token_enc).map(s => ({ id: s.id, name: s.name }))

  return NextResponse.json({
    negocio: {
      mrr, precoMensal: MONTHLY_PRICE_BRL,
      assinantes: buckets.assinante, trials: buckets.trial, expiradas: buckets.expirada, suspensas: buckets.suspensa,
      novos7, novos30,
      conversao, elegiveis: elegiveis.length, convertidas,
      vencendo7, vencendo14: vencendo.length, vencendoLista: vencendo,
    },
    produto: {
      gmv, pedidosPagos, ticketMedio, pedidos30, pedidosTotal: orders.length,
      ativas7, ativas30, inativas, totalLojas: stores.length,
      topLojistas, porSegmento, adocao, bySource,
    },
    assinatura: {
      novosAssin30, renov30, churn30, churnRate, serie,
    },
    operacional: {
      semTokenCount: semToken.length, semToken,
      suspensas: buckets.suspensa,
    },
  })
}
