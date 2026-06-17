import { NextRequest, NextResponse } from 'next/server'
import { getOrders, getOrder } from '@/lib/storage'
import { getSession } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (id) {
    const order = await getOrder(id)
    if (!order) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
    return NextResponse.json(order)
  }

  const orders = await getOrders()
  return NextResponse.json(orders)
}
