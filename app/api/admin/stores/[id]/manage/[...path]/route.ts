import { NextRequest, NextResponse } from 'next/server'
import { getStoreApiContext, auditManagement } from '@/lib/storeApiContext'
import * as store from '@/app/api/store/route'
import * as products from '@/app/api/products/route'
import * as product from '@/app/api/products/[id]/route'
import * as upload from '@/app/api/products/upload/route'
import * as categories from '@/app/api/categories/route'
import * as category from '@/app/api/categories/[id]/route'
import * as storefront from '@/app/api/storefront/route'
import * as coupons from '@/app/api/coupons/route'
import * as orders from '@/app/api/orders/route'
import * as inventory from '@/app/api/inventory/route'

export const dynamic = 'force-dynamic'
type Handler = (req: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response>

async function dispatch(req: NextRequest, { params }: { params: Promise<{ id: string; path: string[] }> }) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { id, path } = await params
  const key = path.join('/')
  const method = req.method
  const simple: Record<string, Partial<Record<string, unknown>>> = {
    inventory: { GET: inventory.GET },
    store: { GET: store.GET, POST: store.POST }, products: { GET: products.GET, POST: products.POST },
    'products/upload': { POST: upload.POST }, categories: { GET: categories.GET, POST: categories.POST },
    storefront: { GET: storefront.GET, PUT: storefront.PUT },
    coupons: { GET: coupons.GET, POST: coupons.POST, PUT: coupons.PUT, DELETE: coupons.DELETE }, orders: { GET: orders.GET },
  }
  const item = path.length === 2 && /^[0-9a-f-]{36}$/i.test(path[1]) ? path[0] === 'products' ? product : path[0] === 'categories' ? category : null : null
  const handler = (simple[key]?.[method] || (item && (method === 'PATCH' ? item.PATCH : method === 'DELETE' ? item.DELETE : null))) as Handler | undefined
  if (!handler) return NextResponse.json({ error: 'Operação indisponível no gerenciamento da loja.' }, { status: 404 })
  // Registra intenção antes de alterar dados; sem auditoria disponível, não escreve.
  const mutating = method !== 'GET'
  try { await auditManagement(context.admin!, id, mutating ? 'management_change_requested' : 'management_view', { resource: key, method }) }
  catch { return NextResponse.json({ error: 'A auditoria está indisponível. Tente novamente.' }, { status: 503 }) }
  const response = await handler(req, { params: Promise.resolve({ id: path[1] }) })
  if (mutating) {
    try { await auditManagement(context.admin!, id, 'management_change_result', { resource: key, method, status: response.status }) }
    catch { console.error('[management] resultado não registrado; intenção preservada', { store: id, resource: key }) }
  }
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const GET = dispatch
export const POST = dispatch
export const PUT = dispatch
export const PATCH = dispatch
export const DELETE = dispatch
