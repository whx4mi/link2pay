import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export function inventoryError(error: { code?: string; message?: string }) {
  const conflict = error.code === 'P0001' || error.code === '23514'
  const unavailable = ['42P01', '42703', '42883', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error.code || '')
  return NextResponse.json({ error: unavailable ? 'O controle de estoque ainda não foi ativado. Fale com o suporte.' : conflict ? error.message || 'O estoque mudou. Recarregue e tente novamente.' : error.code === '42501' ? 'Operação não permitida nesta loja.' : 'Não foi possível salvar o produto.' }, { status: unavailable ? 503 : conflict ? 409 : error.code === '42501' ? 403 : 400 })
}

export async function withAvailability<T extends { inventory_stock_id?: string | null; units_per_item?: number; sold_out?: boolean }>(db: SupabaseClient, storeId: string, products: T[]): Promise<(T & { available_quantity?: number })[]> {
  const ids = Array.from(new Set(products.map(p => p.inventory_stock_id).filter((id): id is string => !!id)))
  if (!ids.length) return products
  const { data, error } = await db.from('inventory_stocks').select('id, on_hand, reserved').eq('store_id', storeId).in('id', ids)
  if (error) throw error
  const stocks = new Map((data || []).map(s => [s.id, s]))
  return products.map(p => {
    if (!p.inventory_stock_id) return p
    const stock = stocks.get(p.inventory_stock_id)
    if (!stock) throw new Error('Estoque vinculado indisponível')
    const available = Math.max(0, Math.floor((stock.on_hand - stock.reserved) / (p.units_per_item || 1)))
    return { ...p, available_quantity: available, sold_out: !!p.sold_out || available === 0 }
  })
}
