'use client'
import { useParams } from 'next/navigation'
import StoreSettings from '@/app/features/store/StoreSettings'
import CatalogManager from '@/app/features/catalog/CatalogManager'
import Appearance from '@/app/features/store/AppearanceEditor'
import Coupons from '@/app/features/store/CouponManager'
import ManagedService from '@/app/features/admin/ManagedService'
import ManagedOrders from '@/app/features/admin/ManagedOrders'

export default function ManageStore() {
  const params = useParams<{ section?: string[] }>()
  const section = params.section?.join('/') || ''
  if (!section) return <ManagedService />
  if (section === 'dados') return <StoreSettings key={section} section="details" />
  if (section === 'dados/identidade') return <StoreSettings key={section} section="identity" />
  if (section === 'dados/operacao') return <StoreSettings key={section} section="operations" />
  if (section === 'dados/pagamentos') return <StoreSettings key={section} section="payments" />
  if (section === 'produtos') return <CatalogManager key={section} />
  if (section === 'categorias') return <CatalogManager key={section} view="categories" />
  if (section === 'produtos/novo') return <CatalogManager key={section} view="editor" />
  if (/^produtos\/[0-9a-f-]{36}\/editar$/i.test(section)) return <CatalogManager key={section} view="editor" productId={section.split('/')[1]} />
  if (section === 'aparencia') return <Appearance />
  if (section === 'cupons') return <Coupons />
  if (section === 'pedidos') return <ManagedOrders />
  return <main className="page"><h1>Tela não encontrada</h1></main>
}
