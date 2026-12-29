'use client'
import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { normalizeStoreSegment, type StoreSegment } from '@/lib/segments'
import { parseSavedCart, rebuildCart, type SavedCartItem } from '@/lib/reorder'
import { readPublishedTheme } from '@/lib/storefrontTheme'
import { StorefrontShell, StorefrontLayout, StorefrontProduct, StorefrontProductGroup } from '@/app/components/storefront/Storefront'
import { BackButton } from '@/app/components/BackNavigation'
import CartIcon from '@/app/components/CartIcon'
import StorefrontCheckout from '@/app/components/storefront/StorefrontCheckout'
import Overlay from '@/app/components/storefront/StorefrontOverlay'
import type { VitrineStore } from '@/app/components/storefront/types'
import { cartStorageKey, readCartDraft, serializeCartDraft } from '@/lib/cartDraft'
import { presentationLabel, type PresentationData } from '@/lib/inventory'

interface VitrineProduct extends PresentationData {
  available_quantity?: number
  id: string; name: string; price: number
  description?: string | null; image_url?: string | null
  category_id?: string | null; sold_out?: boolean
}
interface VitrineCategory { id: string; name: string }
interface CatalogResponse { store: VitrineStore; products: VitrineProduct[]; categories: VitrineCategory[] }

async function fetchCatalog(slug: string, signal?: AbortSignal): Promise<CatalogResponse> {
  const res = await fetch(`/api/public/store/${encodeURIComponent(slug)}`, { cache: 'no-store', signal })
  const data = await res.json()
  if (!res.ok || !data.store) throw new Error(data.error || 'Não foi possível carregar a loja. Tente novamente.')
  return { store: data.store, products: data.products || [], categories: data.categories || [] }
}

// Termos da vitrine por segmento.
const VIT_COPY: Record<StoreSegment, { catalog: string; soldOut: string; searchPlaceholder: string }> = {
  food: { catalog: 'Cardápio', soldOut: 'esgotado', searchPlaceholder: '🔍 Buscar no cardápio...' },
  conveniencia: { catalog: 'Catálogo de conveniência', soldOut: 'esgotado', searchPlaceholder: '🔍 Buscar bebidas, gelo, petiscos...' },
  moda: { catalog: 'Catálogo', soldOut: 'esgotado', searchPlaceholder: '🔍 Buscar no catálogo...' },
  servicos: { catalog: 'Serviços', soldOut: 'indisponível', searchPlaceholder: '🔍 Buscar serviço...' },
  outros: { catalog: 'Catálogo', soldOut: 'indisponível', searchPlaceholder: '🔍 Buscar...' },
}

function waLink(whatsapp: string, storeName: string) {
  const digits = whatsapp.replace(/\D/g, '')
  const phone = digits.startsWith('55') ? digits : `55${digits}`
  const text = encodeURIComponent(`Olá! Vi a vitrine da ${storeName} e quero fazer um pedido.`)
  return `https://wa.me/${phone}?text=${text}`
}

export default function Vitrine() {
  const { slug } = useParams()
  const router = useRouter()
  const [store, setStore] = useState<VitrineStore | null>(null)
  const [products, setProducts] = useState<VitrineProduct[]>([])
  const [categories, setCategories] = useState<VitrineCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [lastOrder, setLastOrder] = useState<SavedCartItem[]>([])
  const [activeCategory, setActiveCategory] = useState('')
  const [message, setMessage] = useState('')
  const [catalogError, setCatalogError] = useState('')
  const [reordering, setReordering] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const [loadedCartSlug, setLoadedCartSlug] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoadedCartSlug(null)
    setLoading(true); setStore(null); setProducts([]); setCategories([]); setCart({}); setActiveCategory(''); setQ(''); setMessage(''); setCatalogError('')
    setShowCheckout(false); setShowOpen(false)
    fetchCatalog(String(slug), controller.signal)
      .then(d => {
        if (!controller.signal.aborted) {
          setStore(d.store); setProducts(d.products); setCategories(d.categories)
          let saved: SavedCartItem[] = []
          try { saved = readCartDraft(localStorage.getItem(cartStorageKey(String(slug))), String(slug)) } catch { /* Armazenamento pode estar bloqueado. */ }
          const restored = rebuildCart(saved, d.products)
          setCart(restored.cart)
          if (saved.length) {
            const notices = [Object.keys(restored.cart).length ? 'Seu carrinho foi recuperado. Confira os itens antes de continuar.' : 'Os itens do carrinho anterior não estão mais disponíveis.']
            if (restored.unavailable.length) notices.push(`${restored.unavailable.length} item(ns) indisponível(is) removido(s).`)
            if (restored.priceChanged.length) notices.push(`Preço atualizado: ${restored.priceChanged.join(', ')}.`)
            setMessage(notices.join(' '))
          }
          setLoadedCartSlug(String(slug))
        }
      })
      .catch(error => { if (!controller.signal.aborted) setCatalogError(error.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [slug, retryKey])

  useEffect(() => {
    setLastOrder([])
    try {
      const raw = localStorage.getItem(`l2p_last_${slug}`)
      setLastOrder(parseSavedCart(raw))
    } catch { /* noop */ }
  }, [slug])

  async function refreshCart(saved: SavedCartItem[], isReorder: boolean) {
    setReordering(true)
    try {
      const latest = await fetchCatalog(String(slug))
      const rebuilt = rebuildCart(saved, latest.products)
      setStore(latest.store); setProducts(latest.products); setCategories(latest.categories)
      setCart(rebuilt.cart); setActiveCategory(''); setQ('')
      if (isReorder) setShowCheckout(false)
      const notices = [Object.keys(rebuilt.cart).length ? (isReorder ? 'Último pedido adicionado. Confira os preços atuais antes de enviar.' : 'Carrinho atualizado. Confira o total e envie novamente.') : 'Nenhum item disponível para adicionar.']
      if (rebuilt.unavailable.length) notices.push(`${rebuilt.unavailable.length} item(ns) indisponível(is) removido(s).`)
      if (rebuilt.priceChanged.length) notices.push(`Preço atualizado: ${rebuilt.priceChanged.join(', ')}.`)
      setMessage(notices.join(' '))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar o carrinho.')
      if (!isReorder) throw error
    }
    finally { setReordering(false) }
  }

  function finishOrder(id: string) {
    try { localStorage.setItem(`l2p_last_${slug}`, JSON.stringify({ version: 2, items: cartItems.map(i => ({ id: i.id, quantity: i.quantity, unit_price: i.unit_price })) })) } catch { /* noop */ }
    try { localStorage.removeItem(cartStorageKey(String(slug))) } catch { /* noop */ }
    setCart({}); setShowCheckout(false)
    router.push(`/p/${id}`)
  }

  function setQty(id: string, qty: number) {
    setCart(c => {
      const next = { ...c }
      if (qty <= 0) delete next[id]
      else { const maximum = Math.min(999, products.find(p => p.id === id)?.available_quantity ?? 999); if (maximum > 0) next[id] = Math.min(maximum, Math.floor(qty)); else delete next[id] }
      return next
    })
  }

  const cartItems = useMemo(() =>
    products
      .filter(p => cart[p.id] > 0)
      .map(p => ({ id: p.id, name: [p.name, presentationLabel(p)].filter(Boolean).join(' · '), unit_price: Number(p.price), quantity: cart[p.id], available_quantity: p.available_quantity })),
    [products, cart])
  const cartCount = cartItems.reduce((a, i) => a + i.quantity, 0)
  const cartTotal = cartItems.reduce((a, i) => a + i.unit_price * i.quantity, 0)

  useEffect(() => {
    // Não sobrescreve um carrinho antes de terminar de carregá-lo, nem em outra loja.
    if (loadedCartSlug !== String(slug)) return
    try {
      const key = cartStorageKey(loadedCartSlug)
      if (!cartItems.length) localStorage.removeItem(key)
      else localStorage.setItem(key, serializeCartDraft(loadedCartSlug, cartItems.map(i => ({ id: i.id, quantity: i.quantity, unit_price: i.unit_price }))))
    } catch { /* A compra continua disponível mesmo sem armazenamento local. */ }
  }, [cartItems, loadedCartSlug, slug])

  const selfservice = !!store?.selfservice
  const isOpen = store ? store.is_open !== false : true
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return products.filter(p => {
      const category = categories.some(c => c.id === p.category_id) ? p.category_id : '_outros'
      return (!activeCategory || category === activeCategory) && (!term || p.name.toLowerCase().includes(term) || (p.description || '').toLowerCase().includes(term))
    })
  }, [products, categories, q, activeCategory])

  const categoryOptions = useMemo(() => {
    const options = categories.filter(c => products.some(p => p.category_id === c.id))
    return products.some(p => !categories.some(c => c.id === p.category_id)) ? [...options, { id: '_outros', name: 'Outros' }] : options
  }, [categories, products])

  const groups = useMemo(() => {
    if (categories.length === 0) return [{ id: '', name: '', items: filtered }]
    const result = categories.map(c => ({ id: c.id, name: c.name, items: filtered.filter(p => p.category_id === c.id) }))
    const orphans = filtered.filter(p => !p.category_id || !categories.some(c => c.id === p.category_id))
    if (orphans.length) result.push({ id: '_outros', name: 'Outros', items: orphans })
    return result.filter(g => g.items.length > 0)
  }, [categories, filtered])

  const [showCheckout, setShowCheckout] = useState(false)
  const [showOpen, setShowOpen] = useState(false)

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!store) return <div role="alert" style={{ padding: '40px', textAlign: 'center' }}><p className="text-danger">{catalogError || 'Loja não encontrada.'}</p><button className="secondary" style={{ marginTop: 16 }} onClick={() => setRetryKey(k => k + 1)}>Tentar novamente</button></div>

  const vc = VIT_COPY[normalizeStoreSegment(store.segment)]
  const theme = readPublishedTheme(store.storefront_theme, store.accent_color)

  return (
    <StorefrontShell theme={theme}>
      <nav className="storefront-toolbar" aria-label="Navegação da loja">
        <BackButton />
        {selfservice && <button type="button" className="secondary cart-button" aria-label={`Ver carrinho, ${cartCount} itens, R$ ${cartTotal.toFixed(2)}`} onClick={() => setShowCheckout(true)}><CartIcon /><span>Carrinho ({cartCount})<strong>R$ {cartTotal.toFixed(2)}</strong></span></button>}
      </nav>
      <StorefrontLayout theme={theme} store={store} catalogTitle={vc.catalog} catalog={<>
      {lastOrder.length > 0 && selfservice && isOpen && cartCount === 0 && (
        <button className="secondary" disabled={reordering} style={{ width: '100%', padding: '12px', marginBottom: '12px' }} onClick={() => refreshCart(lastOrder, true)}>
          {reordering ? 'Atualizando catálogo...' : '🔄 Pedir de novo (último pedido)'}
        </button>
      )}

      {store.open_amount && isOpen && (
        <button className="secondary" style={{ width: '100%', padding: '12px', marginBottom: '12px' }} onClick={() => setShowOpen(true)}>
          💵 {store.open_amount_label || 'Pagar um valor'}
        </button>
      )}

      {message && <div className="card mb-16" role="status">{message}</div>}

      {theme.show_categories && categoryOptions.length > 1 && <nav aria-label="Categorias" className="mb-16" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
        {[{ id: '', name: 'Todos' }, ...categoryOptions].map(c => <button key={c.id || 'all'} type="button" aria-pressed={activeCategory === c.id} className={activeCategory === c.id ? 'primary' : 'secondary'} style={{ whiteSpace: 'nowrap', padding: '8px 14px' }} onClick={() => setActiveCategory(c.id)}>{c.name}</button>)}
      </nav>}

      {products.length > 3 && (
        <div className="mb-16">
          <input aria-label="Buscar produtos" value={q} onChange={e => setQ(e.target.value)} placeholder={vc.searchPlaceholder} />
        </div>
      )}

      {products.length === 0 ? (
        <div className="card mb-16"><div className="text-muted" style={{ textAlign: 'center', padding: '24px' }}>{vc.catalog} em breve.</div></div>
      ) : filtered.length === 0 ? (
        <div className="card mb-16"><div className="text-muted" style={{ textAlign: 'center', padding: '24px' }}>{q ? `Nada encontrado para "${q}".` : 'Nenhum produto nesta categoria.'}</div></div>
      ) : (
        groups.map(g => (
          <StorefrontProductGroup key={g.id || 'all'} title={g.name}>
            {g.items.map(p => <StorefrontProduct key={p.id} product={p} theme={theme} qty={cart[p.id] || 0} selfservice={selfservice} soldOutLabel={vc.soldOut} onSetQty={setQty} />)}
          </StorefrontProductGroup>
        ))
      )}

      {!selfservice && store.whatsapp && (
        <a href={waLink(store.whatsapp, store.name)} target="_blank" rel="noreferrer" style={{ display: 'block', textAlign: 'center', width: '100%', padding: '14px', fontSize: '16px', background: 'var(--sf-brand)', color: 'var(--sf-ink)', borderRadius: 'var(--radius)' }}>
            📱 Fazer pedido no WhatsApp
        </a>
      )}

      {selfservice && !isOpen && (
        <div className="card mb-16" style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 600 }}>🔴 Loja fechada no momento</div>
          <div className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
            {store.next_open ? `Voltamos ${store.next_open}.` : 'Volte durante o horário de funcionamento.'} Você pode montar o carrinho, mas o pedido só é enviado com a loja aberta.
          </div>
        </div>
      )}
      </>} />

      {selfservice && cartCount > 0 && !showCheckout && !showOpen && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 16px', background: 'var(--card, #14151a)', borderTop: '1px solid var(--border)', boxShadow: '0 -4px 16px rgba(0,0,0,0.3)' }}>
          <div style={{ maxWidth: 980, margin: '0 auto' }}>
            <button className="primary cart-button" style={{ width: '100%', padding: '14px', fontSize: '16px', justifyContent: 'center' }} onClick={() => setShowCheckout(true)}>
              <CartIcon /> Ver carrinho • {cartCount} {cartCount === 1 ? 'item' : 'itens'} • R$ {cartTotal.toFixed(2)}
            </button>
          </div>
        </div>
      )}

      {selfservice && (
        <StorefrontCheckout
          key={String(slug)}
          open={showCheckout}
          slug={String(slug)}
          items={cartItems}
          total={cartTotal}
          store={store}
          onSetQty={setQty}
          onClose={() => setShowCheckout(false)}
          onDone={finishOrder}
          onChanged={() => refreshCart(cartItems.map(i => ({ id: i.id, quantity: i.quantity, unit_price: i.unit_price })), false)}
        />
      )}

      {showOpen && (
        <OpenAmount
          slug={String(slug)}
          label={store.open_amount_label || 'Pagar um valor'}
          onClose={() => setShowOpen(false)}
          onDone={(id) => router.push(`/p/${id}`)}
        />
      )}
    </StorefrontShell>
  )
}

function OpenAmount({ slug, label, onClose, onDone }: {
  slug: string; label: string; onClose: () => void; onDone: (id: string) => void
}) {
  const [amount, setAmount] = useState('')
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit() {
    const value = Number(String(amount).replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) { setError('Informe um valor válido.'); return }
    if (!name.trim()) { setError('Informe seu nome.'); return }
    setSubmitting(true); setError('')
    const res = await fetch('/api/public/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, customer_name: name, customer_contact: contact, open_amount: value }),
    })
    const d = await res.json()
    setSubmitting(false)
    if (res.ok && d.id) onDone(d.id)
    else setError(d.error || 'Não foi possível gerar o pagamento.')
  }

  return (
    <Overlay title={label} onClose={onClose} busy={submitting}>
      <div className="checkout-heading flex justify-between items-center mb-16">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>{label}</h2>
        <BackButton disabled={submitting} onClick={onClose} />
      </div>
      {error && <div className="error-msg">{error}</div>}
      <div className="card mb-16">
        <div className="field">
          <label>Valor (R$) *</label>
          <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" placeholder="0,00" />
        </div>
        <div className="field">
          <label>Seu nome *</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Como te chamamos" />
        </div>
        <div className="field">
          <label>WhatsApp / contato</label>
          <input value={contact} onChange={e => setContact(e.target.value)} placeholder="(45) 99999-9999" />
        </div>
      </div>
      <button className="primary" style={{ width: '100%', padding: 14, fontSize: 16 }} onClick={submit} disabled={submitting}>
        {submitting ? 'Gerando...' : 'Continuar para o pagamento'}
      </button>
    </Overlay>
  )
}
