'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { normalizeStoreSegment, type StoreSegment } from '@/lib/segments'
import { defaultDeliverySettings, quoteDelivery, type DeliverySettings } from '@/lib/delivery'
import { calculateOrderAmounts } from '@/lib/orderAmounts'
import { parseSavedCart, rebuildCart, type SavedCartItem } from '@/lib/reorder'
import { readPublishedTheme, type StorefrontTheme } from '@/lib/storefrontTheme'
import { StorefrontShell, StorefrontLayout, StorefrontProduct, StorefrontProductGroup } from '@/app/components/storefront/Storefront'
import { BackButton } from '@/app/components/BackNavigation'
import CartIcon from '@/app/components/CartIcon'

interface VitrineProduct {
  id: string; name: string; price: number
  description?: string | null; image_url?: string | null
  category_id?: string | null; sold_out?: boolean
}
interface VitrineCategory { id: string; name: string }
interface VitrineStore {
  name: string; whatsapp: string | null; slug: string; segment?: string
  logo_url?: string | null; cover_url?: string | null; accent_color?: string | null
  selfservice?: boolean; pay_on_delivery?: boolean; can_pay_online?: boolean
  open_amount?: boolean; open_amount_label?: string
  is_open?: boolean; next_open?: string | null
  delivery_settings?: DeliverySettings
  storefront_theme?: StorefrontTheme
}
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

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setStore(null); setProducts([]); setCategories([]); setCart({}); setActiveCategory(''); setQ(''); setMessage(''); setCatalogError('')
    setShowCheckout(false); setShowOpen(false)
    fetchCatalog(String(slug), controller.signal)
      .then(d => {
        if (!controller.signal.aborted) { setStore(d.store); setProducts(d.products); setCategories(d.categories) }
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
      setCart(rebuilt.cart); setActiveCategory(''); setQ(''); setShowCheckout(false)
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
    router.push(`/p/${id}`)
  }

  function setQty(id: string, qty: number) {
    setCart(c => {
      const next = { ...c }
      if (qty <= 0) delete next[id]
      else next[id] = Math.min(999, Math.floor(qty))
      return next
    })
  }

  const cartItems = useMemo(() =>
    products
      .filter(p => cart[p.id] > 0)
      .map(p => ({ id: p.id, name: p.name, unit_price: Number(p.price), quantity: cart[p.id] })),
    [products, cart])
  const cartCount = cartItems.reduce((a, i) => a + i.quantity, 0)
  const cartTotal = cartItems.reduce((a, i) => a + i.unit_price * i.quantity, 0)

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

      {showCheckout && (
        <Checkout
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

interface CartLine { id: string; name: string; unit_price: number; quantity: number }

function Overlay({ children, onClose, busy = false, title }: { children: ReactNode; onClose: () => void; busy?: boolean; title: string }) {
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const busyRef = useRef(busy)
  busyRef.current = busy
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busyRef.current) { e.preventDefault(); closeRef.current() }
      if (e.key !== 'Tab') return
      const nodes = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], textarea:not(:disabled), [tabindex="0"]')
      if (!nodes?.length) { e.preventDefault(); return }
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); previousFocus?.focus() }
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, padding: 0 }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="page" style={{ maxWidth: 560, width: '100%', margin: 0, maxHeight: '92dvh', overflowY: 'auto', background: 'var(--bg, #0d0e12)', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: '0 16px 32px' }}>
        {children}
      </div>
    </div>
  )
}

function Checkout({ slug, items, total, store, onClose, onDone, onChanged, onSetQty }: {
  slug: string; items: CartLine[]; total: number; store: VitrineStore
  onClose: () => void; onDone: (id: string) => void
  onChanged: () => Promise<void>
  onSetQty: (id: string, qty: number) => void
}) {
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const canOnline = !!store.can_pay_online
  const canDelivery = !!store.pay_on_delivery
  const [payMode, setPayMode] = useState<'online' | 'on_delivery'>(canOnline ? 'online' : 'on_delivery')
  const [payMethod, setPayMethod] = useState<'pix' | 'cartao' | 'dinheiro'>('pix')
  const [changeFor, setChangeFor] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [zoneId, setZoneId] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [couponQuote, setCouponQuote] = useState<{ code: string; discount: number; signature: string } | null>(null)
  const [couponError, setCouponError] = useState('')
  const [applying, setApplying] = useState(false)
  const cartSignature = JSON.stringify(items.map(i => [i.id, i.quantity, i.unit_price]))
  const coupon = couponQuote?.signature === cartSignature && couponQuote.code === couponCode.trim().toUpperCase() ? couponQuote : null
  const settings = store.delivery_settings || defaultDeliverySettings()
  const zone = settings.zones.find(z => z.id === zoneId)
  const fee = fulfillment === 'delivery' && settings.enabled ? zone?.fee || 0 : 0
  const grandTotal = items.length ? calculateOrderAmounts(items, coupon?.discount ?? 0, fee).total : 0
  let deliveryError = ''
  try { quoteDelivery(settings, fulfillment, zoneId, total) }
  catch (e) { deliveryError = e instanceof Error ? e.message : 'Revise a entrega.' }

  async function applyCoupon() {
    setApplying(true); setCouponError(''); setCouponQuote(null)
    try {
      const res = await fetch('/api/public/coupon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, code: couponCode, items: items.map(i => ({ id: i.id, quantity: i.quantity })) }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível aplicar o cupom.')
      if (Math.round(data.subtotal * 100) !== Math.round(total * 100)) { await onChanged(); return }
      setCouponCode(data.code); setCouponQuote({ code: data.code, discount: data.discount, signature: cartSignature })
    } catch (e) { setCouponError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setApplying(false) }
  }

  async function submit() {
    if (!items.length || store.is_open === false) return
    if (couponCode.trim() && !coupon) { setCouponError('Aplique o cupom ao carrinho atual ou remova o código para continuar.'); return }
    if (grandTotal <= 0) { setError('O total após o desconto deve ser maior que zero.'); return }
    if (!name.trim()) { setError('Informe seu nome.'); return }
    if (deliveryError) { setError(deliveryError); return }
    if (fulfillment === 'delivery' && !address.trim()) { setError('Informe o endereço de entrega.'); return }
    if (payMode === 'on_delivery' && !payMethod) { setError('Escolha a forma de pagamento.'); return }
    if (payMode === 'on_delivery' && payMethod === 'dinheiro' && changeFor && Number(changeFor.replace(',', '.')) < grandTotal) { setError('O valor para troco deve cobrir o total com a entrega.'); return }
    setSubmitting(true); setError('')
    try {
      const res = await fetch('/api/public/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        customer_name: name,
        customer_contact: contact,
        items: items.map(i => ({ id: i.id, quantity: i.quantity })),
        fulfillment,
        delivery_zone_id: fulfillment === 'delivery' ? zoneId : null,
        expected_total: grandTotal,
        coupon_code: coupon?.code,
        address: fulfillment === 'delivery' ? address : null,
        notes,
        pay_on_delivery: payMode === 'on_delivery',
        pay_method: payMode === 'on_delivery' ? payMethod : null,
        change_for: payMode === 'on_delivery' && payMethod === 'dinheiro' && changeFor ? Number(String(changeFor).replace(',', '.')) : null,
      }),
    })
      const d = await res.json()
      if (res.status === 409) { await onChanged(); return }
      if (res.ok && d.id) onDone(d.id)
      else { setError(d.error || 'Não foi possível enviar o pedido.'); if (res.status === 400) setCouponQuote(null) }
    } catch { setError('Não foi possível conectar. Confira sua conexão e tente novamente.') }
    finally { setSubmitting(false) }
  }

  return (
    <Overlay title="Seu carrinho e pagamento" onClose={onClose} busy={submitting || applying}>
      <div className="checkout-heading flex justify-between items-center mb-16">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Seu carrinho</h2>
        <BackButton disabled={submitting || applying} onClick={onClose} />
      </div>

      {items.length === 0 ? <div className="card"><p>Seu carrinho está vazio.</p><button className="primary" style={{ marginTop: 16 }} onClick={onClose}>Continuar comprando</button></div> : <>
      <div className="card mb-16">
        {items.map(i => (
          <div key={i.id} className="cart-line">
            <div><span>{i.name}</span><div className="text-muted">R$ {(i.quantity * i.unit_price).toFixed(2)}</div></div>
            <div className="flex items-center gap-8">
              <button type="button" className="secondary" aria-label={`Diminuir ${i.name} no carrinho`} disabled={submitting || applying} onClick={() => onSetQty(i.id, i.quantity - 1)}>−</button>
              <span aria-label={`Quantidade de ${i.name} no carrinho`}>{i.quantity}</span>
              <button type="button" className="secondary" aria-label={`Aumentar ${i.name} no carrinho`} disabled={submitting || applying || i.quantity >= 999} onClick={() => onSetQty(i.id, i.quantity + 1)}>+</button>
            </div>
          </div>
        ))}
        <div className="flex justify-between" style={{ paddingTop: 10 }}><span>Produtos</span><span>R$ {total.toFixed(2)}</span></div>
        {coupon && <div className="flex justify-between" role="status"><span>Cupom {coupon.code}</span><span>− R$ {coupon.discount.toFixed(2)}</span></div>}
        {fulfillment === 'delivery' && <div className="flex justify-between"><span>Taxa de entrega</span><span>{settings.enabled && !zone ? 'Escolha a área' : `R$ ${fee.toFixed(2)}`}</span></div>}
        <div className="flex justify-between" style={{ padding: '10px 0 0', fontWeight: 700, fontSize: 17 }}>
          <span>{fulfillment === 'delivery' && settings.enabled && !zone ? 'Total parcial' : 'Total'}</span><span style={{ color: 'var(--accent)' }}>R$ {grandTotal.toFixed(2)}</span>
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}

      <div className="card mb-16">
        <label htmlFor="checkout-coupon">Cupom de desconto</label>
        <div className="coupon-entry"><input id="checkout-coupon" value={couponCode} maxLength={32} autoCapitalize="characters" disabled={submitting || applying} placeholder="Digite seu cupom" onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponQuote(null); setCouponError('') }} />
          <button className="secondary" type="button" disabled={submitting || applying || !couponCode.trim()} onClick={applyCoupon}>{applying ? 'Validando...' : 'Aplicar'}</button></div>
        {couponCode && <button className="secondary" style={{ marginTop: 8 }} disabled={submitting || applying} onClick={() => { setCouponCode(''); setCouponQuote(null); setCouponError('') }}>Remover cupom</button>}
        {couponError && <p role="alert" style={{ marginTop: 8 }}>{couponError}</p>}
        {couponQuote && !coupon && <p role="status">Carrinho alterado. Aplique o cupom novamente para revisar o desconto.</p>}
        <p className="text-muted" style={{ marginTop: 8, fontSize: 12 }}>Um cupom por pedido. O desconto não inclui o frete.</p>
      </div>

      <div className="card mb-16">
        <div className="field">
          <label htmlFor="checkout-name">Seu nome *</label>
          <input id="checkout-name" value={name} onChange={e => setName(e.target.value)} placeholder="Como te chamamos" />
        </div>
        <div className="field">
          <label>WhatsApp / contato</label>
          <input value={contact} onChange={e => setContact(e.target.value)} placeholder="(45) 99999-9999" />
        </div>
        <div className="field">
          <label>Como receber</label>
          <div className="flex" style={{ gap: 8 }}>
            <button className={fulfillment === 'pickup' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setFulfillment('pickup')}>Retirada</button>
            <button className={fulfillment === 'delivery' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setFulfillment('delivery')}>Entrega</button>
          </div>
        </div>
        {fulfillment === 'delivery' && (
          <div className="field">
            {settings.enabled && <>
              <label htmlFor="checkout-zone">Bairro / área de entrega *</label>
              <select id="checkout-zone" value={zoneId} onChange={e => setZoneId(e.target.value)}>
                <option value="">Escolha sua área</option>
                {settings.zones.map(z => <option key={z.id} value={z.id}>{z.name} — R$ {z.fee.toFixed(2)}</option>)}
              </select>
              <p className="text-muted" style={{ fontSize: 12, margin: '8px 0' }}>Entregamos somente nas áreas listadas. Mínimo de R$ {settings.minimum_order.toFixed(2)} em produtos. Estimativa de {settings.estimate_min}–{settings.estimate_max} min após a confirmação da loja.</p>
            </>}
            <label htmlFor="checkout-address">Endereço de entrega *</label>
            <input id="checkout-address" value={address} onChange={e => setAddress(e.target.value)} placeholder="Rua, número, bairro, complemento" />
            {deliveryError && <p role="status" className="text-muted" style={{ marginTop: 8 }}>{deliveryError}</p>}
          </div>
        )}
        <div className="field">
          <label>Observações</label>
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex.: sem cebola, troco para R$ 50" />
        </div>
      </div>

      {(canOnline && canDelivery) && (
        <div className="card mb-16">
          <label>Pagamento</label>
          <div className="flex" style={{ gap: 8, marginTop: 6 }}>
            <button className={payMode === 'online' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setPayMode('online')}>Pagar agora (Pix/cartão)</button>
            <button className={payMode === 'on_delivery' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setPayMode('on_delivery')}>Pagar na {fulfillment === 'delivery' ? 'entrega' : 'retirada'}</button>
          </div>
        </div>
      )}

      {payMode === 'on_delivery' && (
        <div className="card mb-16">
          <label>Forma de pagamento na {fulfillment === 'delivery' ? 'entrega' : 'retirada'}</label>
          <div className="flex" style={{ gap: 8, marginTop: 6 }}>
            <button className={payMethod === 'pix' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setPayMethod('pix')}>Pix</button>
            <button className={payMethod === 'cartao' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setPayMethod('cartao')}>Cartão</button>
            <button className={payMethod === 'dinheiro' ? 'primary' : 'secondary'} style={{ flex: 1, padding: 10 }} onClick={() => setPayMethod('dinheiro')}>Dinheiro</button>
          </div>
          {payMethod === 'dinheiro' && (
            <div className="field" style={{ marginTop: 10 }}>
              <label>Precisa de troco? Troco para quanto?</label>
              <input value={changeFor} onChange={e => setChangeFor(e.target.value)} inputMode="decimal" placeholder="Ex.: 50,00 (deixe vazio se não precisa)" />
            </div>
          )}
        </div>
      )}

      {!canOnline && !canDelivery && <p role="alert">A loja não tem uma forma de pagamento disponível.</p>}
      {store.is_open === false && <p role="status">A loja está fechada. Você pode revisar o carrinho e pedir quando ela abrir.</p>}
      {grandTotal <= 0 && <p role="alert">O total após o desconto deve ser maior que zero.</p>}
      <button className="primary" style={{ width: '100%', padding: 14, fontSize: 16 }} onClick={submit} disabled={submitting || applying || grandTotal <= 0 || store.is_open === false || !!deliveryError || (!canOnline && !canDelivery)}>
        {submitting ? 'Enviando...' : payMode === 'online' ? `Pagar R$ ${grandTotal.toFixed(2)}` : 'Enviar pedido'}
      </button>
      </>}
    </Overlay>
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
