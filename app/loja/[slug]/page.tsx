'use client'
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { normalizeStoreSegment, type StoreSegment } from '@/lib/segments'
import { defaultDeliverySettings, quoteDelivery, type DeliverySettings } from '@/lib/delivery'
import { calculateOrderAmounts } from '@/lib/orderAmounts'
import { parseSavedCart, rebuildCart, type SavedCartItem } from '@/lib/reorder'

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

  const accent = store?.accent_color || undefined
  const pageStyle: CSSProperties = { maxWidth: '560px', marginTop: '24px' }
  if (accent) (pageStyle as Record<string, string>)['--accent'] = accent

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

  return (
    <div className="page" style={pageStyle}>
      {store.cover_url && (
        <img src={store.cover_url} alt="capa" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 'var(--radius)', marginBottom: 12 }} />
      )}
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        {store.logo_url && (
          <img src={store.logo_url} alt={store.name} style={{ width: 72, height: 72, borderRadius: 16, objectFit: 'cover', margin: '0 auto 8px' }} />
        )}
        <h1 style={{ fontSize: '26px', fontWeight: 700 }}>{store.name}</h1>
        <div className="text-muted" style={{ marginTop: '4px' }}>{selfservice ? 'Faça seu pedido' : vc.catalog}</div>
        <div style={{ marginTop: 8 }}>
          {isOpen
            ? <span className="badge paid">🟢 Aberto agora</span>
            : <span className="badge expired">🔴 Fechado{store.next_open ? ` · abre ${store.next_open}` : ''}</span>}
        </div>
      </div>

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

      {categoryOptions.length > 1 && <nav aria-label="Categorias" className="mb-16" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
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
          <div key={g.id || 'all'} className="card mb-16">
            {g.name && <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>{g.name}</div>}
            {g.items.map(p => <ProductRow key={p.id} p={p} qty={cart[p.id] || 0} selfservice={selfservice} soldOutLabel={vc.soldOut} onSetQty={setQty} />)}
          </div>
        ))
      )}

      {!selfservice && store.whatsapp && (
        <a href={waLink(store.whatsapp, store.name)} target="_blank" rel="noreferrer">
          <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px', background: '#075E54', borderColor: 'transparent' }}>
            📱 Fazer pedido no WhatsApp
          </button>
        </a>
      )}

      <div style={{ textAlign: 'center', marginTop: '24px', marginBottom: cartCount > 0 ? 80 : 0 }}>
        <span className="text-muted" style={{ fontSize: '12px' }}>{store.name}</span>
      </div>

      {selfservice && !isOpen && (
        <div className="card mb-16" style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 600 }}>🔴 Loja fechada no momento</div>
          <div className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
            {store.next_open ? `Voltamos ${store.next_open}.` : 'Volte durante o horário de funcionamento.'} Você pode montar o carrinho, mas o pedido só é enviado com a loja aberta.
          </div>
        </div>
      )}

      {selfservice && isOpen && cartCount > 0 && !showCheckout && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 16px', background: 'var(--card, #14151a)', borderTop: '1px solid var(--border)', boxShadow: '0 -4px 16px rgba(0,0,0,0.3)' }}>
          <div style={{ maxWidth: 560, margin: '0 auto' }}>
            <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px' }} onClick={() => setShowCheckout(true)}>
              Ver pedido • {cartCount} {cartCount === 1 ? 'item' : 'itens'} • R$ {cartTotal.toFixed(2)}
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
    </div>
  )
}

interface CartLine { id: string; name: string; unit_price: number; quantity: number }

function ProductRow({ p, qty, selfservice, soldOutLabel, onSetQty }: { p: VitrineProduct; qty: number; selfservice: boolean; soldOutLabel: string; onSetQty: (id: string, qty: number) => void }) {
  return <div className="flex" style={{ gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border)', opacity: p.sold_out ? 0.55 : 1 }}>
    {p.image_url && <img src={p.image_url} alt={p.name} style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="flex justify-between" style={{ gap: 8 }}>
        <span style={{ fontWeight: 600 }}>{p.name}{p.sold_out && <span className="badge pending" style={{ marginLeft: 6, fontSize: 11 }}>{soldOutLabel}</span>}</span>
        <span style={{ color: 'var(--accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {Number(p.price).toFixed(2)}</span>
      </div>
      {p.description && <div className="text-muted" style={{ fontSize: 13, marginTop: 2 }}>{p.description}</div>}
      {selfservice && !p.sold_out && <div style={{ marginTop: 8 }}>
        {qty === 0 ? <button className="secondary" aria-label={`Adicionar ${p.name}`} style={{ padding: '4px 14px' }} onClick={() => onSetQty(p.id, 1)}>+ Adicionar</button> :
          <div className="flex items-center" style={{ gap: 12 }}>
            <button className="secondary" aria-label={`Diminuir ${p.name}`} onClick={() => onSetQty(p.id, qty - 1)}>−</button>
            <span style={{ fontWeight: 700 }}>{qty}</span>
            <button className="secondary" aria-label={`Aumentar ${p.name}`} disabled={qty >= 999} onClick={() => onSetQty(p.id, qty + 1)}>+</button>
          </div>}
      </div>}
    </div>
  </div>
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, padding: 0 }}>
      <div className="page" style={{ maxWidth: 560, width: '100%', margin: 0, maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg, #0d0e12)', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: '20px 16px 32px' }}>
        {children}
      </div>
    </div>
  )
}

function Checkout({ slug, items, total, store, onClose, onDone, onChanged }: {
  slug: string; items: CartLine[]; total: number; store: VitrineStore
  onClose: () => void; onDone: (id: string) => void
  onChanged: () => Promise<void>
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
  const settings = store.delivery_settings || defaultDeliverySettings()
  const zone = settings.zones.find(z => z.id === zoneId)
  const fee = fulfillment === 'delivery' && settings.enabled ? zone?.fee || 0 : 0
  const grandTotal = calculateOrderAmounts(items, 0, fee).total
  let deliveryError = ''
  try { quoteDelivery(settings, fulfillment, zoneId, total) }
  catch (e) { deliveryError = e instanceof Error ? e.message : 'Revise a entrega.' }

  async function submit() {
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
      else setError(d.error || 'Não foi possível enviar o pedido.')
    } catch { setError('Não foi possível conectar. Confira sua conexão e tente novamente.') }
    finally { setSubmitting(false) }
  }

  return (
    <Overlay>
      <div className="flex justify-between items-center mb-16">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Seu pedido</h2>
        <button className="secondary" disabled={submitting} style={{ padding: '6px 12px' }} onClick={onClose}>Voltar</button>
      </div>

      <div className="card mb-16">
        {items.map(i => (
          <div key={i.id} className="flex justify-between" style={{ padding: '6px 0' }}>
            <span>{i.quantity}x {i.name}</span>
            <span className="text-muted">R$ {(i.quantity * i.unit_price).toFixed(2)}</span>
          </div>
        ))}
        <div className="flex justify-between" style={{ paddingTop: 10 }}><span>Produtos</span><span>R$ {total.toFixed(2)}</span></div>
        {fulfillment === 'delivery' && <div className="flex justify-between"><span>Taxa de entrega</span><span>{settings.enabled && !zone ? 'Escolha a área' : `R$ ${fee.toFixed(2)}`}</span></div>}
        <div className="flex justify-between" style={{ padding: '10px 0 0', fontWeight: 700, fontSize: 17 }}>
          <span>{fulfillment === 'delivery' && settings.enabled && !zone ? 'Total parcial' : 'Total'}</span><span style={{ color: 'var(--accent)' }}>R$ {grandTotal.toFixed(2)}</span>
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}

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
      <button className="primary" style={{ width: '100%', padding: 14, fontSize: 16 }} onClick={submit} disabled={submitting || !!deliveryError || (!canOnline && !canDelivery)}>
        {submitting ? 'Enviando...' : payMode === 'online' ? `Pagar R$ ${grandTotal.toFixed(2)}` : 'Enviar pedido'}
      </button>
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
    <Overlay>
      <div className="flex justify-between items-center mb-16">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>{label}</h2>
        <button className="secondary" style={{ padding: '6px 12px' }} onClick={onClose}>Voltar</button>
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
