import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

// Escapa um campo para CSV (aspas, vírgula, quebra de linha).
function cell(v: unknown): string {
  const s = v == null ? '' : String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
function toCsv(rows: (unknown[])[]): string {
  return '﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n')
}
function csvResponse(name: string, rows: (unknown[])[]) {
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  })
}

function storeStatus(s: { plan: string; pro_until: string | null; suspended: boolean; mp_subscription_id: string | null }): string {
  if (s.suspended) return 'suspensa'
  const active = s.plan === 'pro' && (!s.pro_until || new Date(s.pro_until) > new Date())
  if (!active) return 'sem acesso'
  return s.mp_subscription_id ? 'assinante' : 'trial'
}

export async function GET(req: NextRequest) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const type = new URL(req.url).searchParams.get('type') || 'lojistas'
  const days = Number(new URL(req.url).searchParams.get('days')) || 90
  const db = supabaseAdmin()
  const hoje = new Date().toISOString().slice(0, 10)

  if (type === 'lojistas') {
    const { data: stores } = await db
      .from('stores')
      .select('id, name, slug, plan, pro_until, suspended, segment, created_at, mp_subscription_id, owner_id')
      .order('created_at', { ascending: false })
    const emails = new Map<string, string>()
    const { data: users } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    for (const u of users?.users ?? []) if (u.email) emails.set(u.id, u.email)

    const { data: orders } = await db.from('orders').select('store_id, status, total')
    const agg = new Map<string, { count: number; paid: number; gmv: number }>()
    for (const o of orders ?? []) {
      if (!o.store_id) continue
      const a = agg.get(o.store_id) || { count: 0, paid: 0, gmv: 0 }
      a.count++
      if (o.status === 'paid') { a.paid++; a.gmv += Number(o.total) || 0 }
      agg.set(o.store_id, a)
    }
    const rows: unknown[][] = [['id', 'nome', 'email', 'segmento', 'plano', 'status', 'acesso_ate', 'pedidos', 'pagos', 'gmv', 'criado_em']]
    for (const s of stores ?? []) {
      const a = agg.get(s.id) || { count: 0, paid: 0, gmv: 0 }
      rows.push([s.id, s.name, emails.get(s.owner_id) || '', s.segment || '', s.plan, storeStatus(s as any),
        s.pro_until ? String(s.pro_until).slice(0, 10) : '', a.count, a.paid, a.gmv.toFixed(2).replace('.', ','), String(s.created_at).slice(0, 10)])
    }
    return csvResponse(`lojistas-${hoje}.csv`, rows)
  }

  if (type === 'pedidos') {
    const since = new Date(Date.now() - days * 86400000).toISOString()
    const { data: orders } = await db
      .from('orders')
      .select('id, store_id, customer_name, total, status, source, created_at, paid_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
    const { data: stores } = await db.from('stores').select('id, name')
    const nome = new Map((stores ?? []).map(s => [s.id, s.name]))
    const rows: unknown[][] = [['id', 'loja', 'cliente', 'total', 'status', 'origem', 'criado_em', 'pago_em']]
    for (const o of orders ?? []) {
      rows.push([o.id, nome.get(o.store_id as string) || '', o.customer_name, Number(o.total).toFixed(2).replace('.', ','),
        o.status, o.source || 'manual', String(o.created_at).slice(0, 16).replace('T', ' '), o.paid_at ? String(o.paid_at).slice(0, 16).replace('T', ' ') : ''])
    }
    return csvResponse(`pedidos-${days}d-${hoje}.csv`, rows)
  }

  if (type === 'mensalidades') {
    const since = new Date(Date.now() - days * 86400000).toISOString()
    const { data: ev } = await db
      .from('subscription_events')
      .select('store_id, type, amount, created_at')
      .in('type', ['subscribed', 'renewed', 'payment_avulso'])
      .gte('created_at', since)
      .order('created_at', { ascending: false })
    const { data: stores } = await db.from('stores').select('id, name')
    const nome = new Map((stores ?? []).map(s => [s.id, s.name]))
    const rows: unknown[][] = [['data', 'loja', 'tipo', 'valor']]
    let total = 0
    for (const e of ev ?? []) {
      total += Number(e.amount) || 0
      rows.push([String(e.created_at).slice(0, 10), nome.get(e.store_id as string) || '', e.type, (Number(e.amount) || 0).toFixed(2).replace('.', ',')])
    }
    rows.push(['', '', 'TOTAL', total.toFixed(2).replace('.', ',')])
    return csvResponse(`mensalidades-${days}d-${hoje}.csv`, rows)
  }

  return NextResponse.json({ error: 'tipo inválido' }, { status: 400 })
}
