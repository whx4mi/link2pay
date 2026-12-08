import { NextRequest, NextResponse } from 'next/server'
import { getStoreApiContext } from '@/lib/storeApiContext'
import { isMissingTableError } from '@/lib/schemaCompatibility'

export const dynamic = 'force-dynamic'

// Checklist derivado da própria loja; não grava progresso nem aceita um alvo no cliente.
export async function GET(req: NextRequest) {
  const context = await getStoreApiContext(req)
  if (context.response) return context.response
  const { store, db } = context
  const [products, appearance] = await Promise.all([
    db.from('products').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('active', true),
    db.from('storefront_settings').select('published').eq('store_id', store.id).maybeSingle(),
  ])
  const missingAppearance = isMissingTableError(appearance.error, 'storefront_settings')
  if (products.error || products.count === null || (appearance.error && !missingAppearance)) {
    return NextResponse.json({ error: 'Não foi possível conferir a configuração da sua loja. Tente novamente.' }, { status: 503 })
  }
  const steps = [
    { id: 'details', title: 'Dados da loja', description: 'Nome e endereço da vitrine definidos.', href: '/settings', done: !!store.name?.trim() && !!store.slug, required: true },
    { id: 'catalog', title: 'Cadastre seus produtos', description: 'Adicione pelo menos um produto ao catálogo.', href: '/products', done: (products.count ?? 0) > 0, required: true },
    { id: 'operation', title: 'Ative os pedidos na vitrine', description: 'Revise também os horários, a retirada e as taxas de entrega.', href: '/settings/operacao', done: !!store.selfservice_enabled, required: true },
    { id: 'payment', title: 'Configure o recebimento', description: 'Escolha pagamento online ou na entrega/retirada.', href: '/settings/pagamentos', done: !!store.mp_access_token_enc || !!store.pay_on_delivery_enabled, required: true },
    { id: 'appearance', title: 'Personalize a aparência', description: missingAppearance ? 'Personalização aguarda ativação. O modelo Original continua disponível.' : 'Opcional: publique seu modelo ou use o Original.', href: '/settings/aparencia', done: !!appearance.data?.published, required: false },
  ]
  return NextResponse.json({ steps }, { headers: { 'Cache-Control': 'no-store' } })
}
