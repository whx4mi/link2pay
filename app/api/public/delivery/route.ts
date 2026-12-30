import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { hasAccess, type Store } from '@/lib/store'
import { DeliveryValidationError, parseDeliverySettings } from '@/lib/delivery'
import { normalizeCep, parsePostalDeliveryInput, PostalCodeError } from '@/lib/postalCode'
import { lookupPostalCode } from '@/lib/postalCodeServer'
import { resolvePostalDelivery } from '@/lib/postalDeliveryServer'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
const headers = { 'Cache-Control': 'no-store' }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body.slug !== 'string' || !/^[a-z0-9-]{1,100}$/.test(body.slug) || !normalizeCep(body.cep)) return NextResponse.json({ error: 'Informe a loja e um CEP válido com oito dígitos.' }, { status: 400, headers })
  try {
    const db = supabaseAdmin()
    const { data, error } = await db.from('stores').select('id, plan, pro_until, suspended, selfservice_enabled, delivery_settings').eq('slug', body.slug).maybeSingle()
    if (error) throw new Error('Store unavailable')
    if (!data || !hasAccess(data as Store) || !data.selfservice_enabled) return NextResponse.json({ error: 'Loja indisponível para pedidos.' }, { status: 404, headers })
    let settings
    try { settings = parseDeliverySettings(data.delivery_settings) }
    catch { throw new Error('Invalid delivery configuration') }
    if (!settings.enabled || !settings.lookup_by_cep) return NextResponse.json({ error: 'A loja não usa cálculo de entrega por CEP.' }, { status: 400, headers })
    // Compartilha o limite distribuído do checkout: consulta e envio consomem o mesmo orçamento.
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip')?.trim() || 'unknown'
    const { data: allowed, error: limitError } = await db.rpc('claim_public_checkout', { p_store_id: data.id, p_client_key: createHash('sha256').update(ip.slice(0,128)).digest('hex'), p_store_limit: 120, p_client_limit: 30 })
    if (limitError) throw new Error('Rate limiter unavailable')
    if (!allowed) return NextResponse.json({ error: 'Muitas consultas. Aguarde um minuto e tente novamente.' }, { status: 429, headers: { ...headers, 'Retry-After': '60' } })
    const address = await lookupPostalCode(body.cep)
    const input = body.delivery_address === undefined ? undefined : parsePostalDeliveryInput(body.delivery_address)
    if (input && input.cep !== address.cep) return NextResponse.json({ error: 'O CEP mudou. Consulte a entrega novamente.' }, { status: 400, headers })
    const result = await resolvePostalDelivery(settings, address, input, body.delivery_zone_id)
    return NextResponse.json({ address, ...result, zone: result.zone ? { id: result.zone.id, name: result.zone.name, fee: result.zone.fee } : null }, { headers })
  } catch (error) {
    if (error instanceof PostalCodeError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status, headers })
    if (error instanceof DeliveryValidationError) return NextResponse.json({ error: error.message, code: 'DELIVERY_AREA_UNAVAILABLE' }, { status: 400, headers })
    return NextResponse.json({ error: 'Não foi possível consultar a entrega. Tente novamente em instantes.' }, { status: 503, headers })
  }
}
