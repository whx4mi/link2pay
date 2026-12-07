'use client'
import { useParams } from 'next/navigation'
import Settings from '@/app/settings/page'
import Products from '@/app/products/page'
import Appearance from '@/app/settings/aparencia/page'
import Coupons from '@/app/settings/cupons/page'
import ManagedService from '@/app/components/ManagedService'
import ManagedOrders from '@/app/components/ManagedOrders'

export default function ManageStore() {
  const params = useParams<{ section?: string[] }>()
  const section = params.section?.join('/') || ''
  if (!section) return <ManagedService />
  if (section === 'dados') return <Settings />
  if (section === 'produtos') return <Products />
  if (section === 'aparencia') return <Appearance />
  if (section === 'cupons') return <Coupons />
  if (section === 'pedidos') return <ManagedOrders />
  return <main className="page"><h1>Tela não encontrada</h1></main>
}
