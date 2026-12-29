'use client'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Product, Category } from '@/types'
import { normalizeStoreSegment, type StoreSegment } from '@/lib/segments'
import ModuleHeader, { ModuleState } from '@/app/components/platform/ModuleHeader'
import { PRESENTATIONS, presentationLabel, type InventoryStock } from '@/lib/inventory'

function isPro(store: { plan?: string; pro_until?: string | null } | null): boolean {
  if (!store || store.plan !== 'pro') return false
  if (!store.pro_until) return true
  return new Date(store.pro_until) > new Date()
}

// Textos da tela de produtos por segmento (placeholders, títulos e termos).
interface SegCopy {
  pageTitle: string; pageSub: string; itemWord: string
  catPlaceholder: string; namePlaceholder: string; descPlaceholder: string
  soldOutLabel: string; soldOutBadge: string
}
const SEG_COPY: Record<StoreSegment, SegCopy> = {
  food: {
    pageTitle: 'Cardápio', pageSub: 'Monte seu cardápio com categorias, fotos e descrições.', itemWord: 'produto',
    catPlaceholder: 'Ex: Lanches, Bebidas, Sobremesas',
    namePlaceholder: 'X-Burguer',
    descPlaceholder: 'Pão, hambúrguer 150g, queijo, alface e tomate',
    soldOutLabel: 'Marcar como esgotado', soldOutBadge: 'esgotado',
  },
  conveniencia: {
    pageTitle: 'Catálogo de conveniência', pageSub: 'Organize bebidas, gelo, petiscos e itens do dia a dia com categorias, fotos e descrições.', itemWord: 'produto',
    catPlaceholder: 'Ex: Bebidas, Gelo, Petiscos, Churrasco',
    namePlaceholder: 'Refrigerante lata 350 ml',
    descPlaceholder: 'Lata 350 ml · unidade · informe marca, volume e apresentação',
    soldOutLabel: 'Marcar como esgotado', soldOutBadge: 'esgotado',
  },
  moda: {
    pageTitle: 'Catálogo', pageSub: 'Monte seu catálogo com categorias, fotos e descrições.', itemWord: 'peça',
    catPlaceholder: 'Ex: Camisetas, Calças, Acessórios',
    namePlaceholder: 'Camiseta básica',
    descPlaceholder: 'Tamanhos P, M, G · 100% algodão · cor preta',
    soldOutLabel: 'Marcar como esgotado', soldOutBadge: 'esgotado',
  },
  servicos: {
    pageTitle: 'Serviços', pageSub: 'Cadastre seus serviços com categorias, fotos e descrições.', itemWord: 'serviço',
    catPlaceholder: 'Ex: Cabelo, Unhas, Estética',
    namePlaceholder: 'Corte de cabelo',
    descPlaceholder: 'Duração ~40min · inclui lavagem e finalização',
    soldOutLabel: 'Marcar como indisponível', soldOutBadge: 'indisponível',
  },
  outros: {
    pageTitle: 'Catálogo', pageSub: 'Monte seu catálogo com categorias, fotos e descrições.', itemWord: 'produto',
    catPlaceholder: 'Ex: Categoria 1, Categoria 2',
    namePlaceholder: 'Nome do produto',
    descPlaceholder: 'Descreva os detalhes do produto',
    soldOutLabel: 'Marcar como indisponível', soldOutBadge: 'indisponível',
  },
}

export default function CatalogManager({ view = 'list', productId }: { view?: 'list' | 'editor' | 'categories'; productId?: string }) {
  const { managed, storeFetch, storeHref } = useStoreWorkspace()
  const router = useRouter()
  const [pro, setPro] = useState(false)
  const [segment, setSegment] = useState('outros')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [query, setQuery] = useState('')

  // Formulário de produto
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [soldOut, setSoldOut] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [newCat, setNewCat] = useState('')
  const [inventoryReady, setInventoryReady] = useState(false)
  const [stocks, setStocks] = useState<InventoryStock[]>([])
  const [presentation, setPresentation] = useState('unidade')
  const [volume, setVolume] = useState('')
  const [sku, setSku] = useState('')
  const [units, setUnits] = useState('1')
  const [stockEnabled, setStockEnabled] = useState(false)
  const [stockId, setStockId] = useState('new')
  const [stockCount, setStockCount] = useState('0')

  async function load() {
    setLoading(true); setError('')
    try {
      const read = async (url: string) => { const response = await storeFetch(url); const data = await response.json().catch(() => null); if (!response.ok || !data) throw new Error(data?.error || 'Não foi possível carregar o catálogo.'); return data }
      const [store, products, categories, inventory] = await Promise.all([read('/api/store'), read('/api/products'), read('/api/categories'), read('/api/inventory')])
      setInventoryReady(inventory.available === true); setStocks(inventory.stocks || [])
      setPro(managed || isPro(store?.store ?? null)); setSegment(store?.store?.segment || 'outros'); setProducts(products); setCategories(categories)
      if (productId) { const product = products.find((p: Product) => p.id === productId); if (!product) throw new Error('Produto não encontrado nesta loja.'); editProduct(product, inventory.stocks || []) }
    } catch (e) { setError(e instanceof TypeError ? 'Falha de conexão. Tente carregar o catálogo novamente.' : e instanceof Error ? e.message : 'Não foi possível carregar o catálogo.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [storeFetch, productId])

  function resetForm() {
    setEditingId(null)
    setName(''); setPrice(''); setCategoryId(''); setDescription(''); setImageUrl(''); setSoldOut(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function editProduct(p: Product, currentStocks: InventoryStock[] = stocks) {
    setEditingId(p.id)
    setName(p.name)
    setPrice(String(p.price))
    setCategoryId(p.category_id || '')
    setDescription(p.description || '')
    setImageUrl(p.image_url || '')
    setSoldOut(!!p.sold_out)
    setPresentation(p.presentation || 'unidade'); setVolume(p.volume || ''); setSku(p.sku || ''); setUnits(String(p.units_per_item || 1))
    setStockEnabled(!!p.inventory_stock_id); setStockId(p.inventory_stock_id || 'new')
    setStockCount(String(currentStocks.find(s => s.id === p.inventory_stock_id)?.on_hand || 0))
  }

  async function saveProduct() {
    const priceNum = Number(price)
    if (!name || !Number.isFinite(priceNum) || priceNum <= 0) {
      setActionError('Preencha nome e preço do produto.')
      return
    }
    setSaving(true); setActionError('')
    try {
    const payload: Record<string, unknown> = { name, price: priceNum }
    if (inventoryReady) {
      Object.assign(payload, { presentation, volume: volume || null, sku: sku || null, units_per_item: Number(units), stock_enabled: stockEnabled, inventory_stock_id: stockEnabled && stockId !== 'new' ? stockId : null })
      if (stockEnabled) {
        const current = stocks.find(s => s.id === stockId)
        if (!current || Number(stockCount) !== current.on_hand) Object.assign(payload, { stock_on_hand: Number(stockCount), ...(current ? { stock_revision: current.revision } : {}) })
        if (!current) payload.stock_name = name
      }
    }
    if (pro) {
      payload.category_id = categoryId || null
      payload.description = description || null
      payload.image_url = imageUrl || null
      payload.sold_out = soldOut
    }
    const res = editingId
      ? await storeFetch(`/api/products/${editingId}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        })
      : await storeFetch('/api/products', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        })
    setSaving(false)
    if (res.ok) { router.push(storeHref('/products')); router.refresh() }
    else { const d = await res.json(); setActionError(d.error || 'Erro ao salvar') }
    } catch { setActionError('Falha de conexão. Os dados do produto continuam nesta tela.') }
    finally { setSaving(false) }
  }

  async function uploadImage(file: File) {
    setUploading(true); setActionError('')
    try {
    const fd = new FormData()
    fd.append('file', file)
    const res = await storeFetch('/api/products/upload', { method: 'POST', body: fd })
    setUploading(false)
    if (res.ok) { const d = await res.json(); setImageUrl(d.url) }
    else { const d = await res.json(); setActionError(d.error || 'Erro no upload') }
    } catch { setActionError('Falha ao enviar a imagem. Tente novamente.') }
    finally { setUploading(false) }
  }

  async function toggleSoldOut(p: Product) {
    await storeFetch(`/api/products/${p.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sold_out: !p.sold_out }),
    })
    load()
  }

  async function removeProduct(id: string) {
    if (!confirm('Remover este produto do catálogo?')) return
    await storeFetch(`/api/products/${id}`, { method: 'DELETE' })
    if (editingId === id) resetForm()
    load()
  }

  async function addCategory() {
    const n = newCat.trim()
    if (!n) return
    const res = await storeFetch('/api/categories', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n }),
    })
    if (res.ok) { setNewCat(''); load() }
    else { const d = await res.json(); alert(d.error || 'Erro') }
  }

  async function renameCategory(c: Category) {
    const n = prompt('Novo nome da categoria:', c.name)
    if (n == null) return
    const res = await storeFetch(`/api/categories/${c.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n }),
    })
    if (res.ok) load(); else { const d = await res.json(); alert(d.error || 'Erro') }
  }

  async function deleteCategory(c: Category) {
    if (!confirm(`Excluir a categoria "${c.name}"? Os produtos ficam sem categoria.`)) return
    await storeFetch(`/api/categories/${c.id}`, { method: 'DELETE' })
    load()
  }

  async function moveCategory(idx: number, dir: -1 | 1) {
    const a = categories[idx]
    const b = categories[idx + dir]
    if (!a || !b) return
    await Promise.all([
      storeFetch(`/api/categories/${a.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sort_order: b.sort_order }) }),
      storeFetch(`/api/categories/${b.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sort_order: a.sort_order }) }),
    ])
    load()
  }

  const catName = (id?: string | null) => categories.find(c => c.id === id)?.name
  const t = SEG_COPY[normalizeStoreSegment(segment)]

  const visibleProducts = products.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <main className="page">
    <ModuleHeader title={view === 'categories' ? 'Categorias' : view === 'editor' ? productId ? 'Editar produto' : 'Novo produto' : t.pageTitle} description={view === 'categories' ? 'Organize as seções do seu catálogo.' : view === 'editor' ? 'Dados, preço e apresentação do item na vitrine.' : t.pageSub} actions={view === 'list' ? <><a className="module-secondary" href={storeHref('/products/categorias')}>Categorias</a><a className="module-primary" href={storeHref('/products/novo')}>+ Novo produto</a></> : <a className="module-secondary" href={storeHref('/products')}>Voltar ao catálogo</a>} />
    <ModuleState loading={loading} error={error} retry={load} />
    {actionError && <p className="error-msg" role="alert">{actionError}</p>}
    {!loading && !error && view === 'categories' && <>
        {/* Categorias (Pro) */}
        {pro && (
          <div className="card mb-24 catalog-categories">
            <div style={{ fontWeight: 600, marginBottom: '12px' }}>Nova categoria</div>
            <label htmlFor="new-category">Nome da categoria</label>
            <div style={{ display: 'flex', gap: '8px', marginBottom: categories.length ? '12px' : 0 }}>
              <input id="new-category" value={newCat} onChange={e => setNewCat(e.target.value)} placeholder={t.catPlaceholder}
                onKeyDown={e => { if (e.key === 'Enter') addCategory() }} />
              <button className="primary" style={{ padding: '10px 16px' }} onClick={addCategory}>Adicionar</button>
            </div>
            {categories.map((c, i) => (
              <div key={c.id} className="order-row">
                <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{c.name}</div>
                <div className="flex items-center gap-8 category-actions">
                  <button className="secondary" aria-label={`Mover ${c.name} para cima`} style={{ padding: '6px 10px' }} disabled={i === 0} onClick={() => moveCategory(i, -1)}>↑</button>
                  <button className="secondary" aria-label={`Mover ${c.name} para baixo`} style={{ padding: '6px 10px' }} disabled={i === categories.length - 1} onClick={() => moveCategory(i, 1)}>↓</button>
                  <details className="action-menu"><summary aria-label={`Ações para a categoria ${c.name}`}>···</summary><div><button onClick={() => renameCategory(c)}>Renomear</button><button onClick={() => deleteCategory(c)}>Excluir categoria</button></div></details>
                </div>
              </div>
            ))}
          </div>
        )}


    </>}
    {!loading && !error && view === 'editor' && <>
        {!inventoryReady && <p className="text-muted" role="status">Apresentações e controle de estoque aguardam ativação. O catálogo atual continua disponível.</p>}
        {/* Form de produto */}
        <div className="card mb-24">
          <div style={{ fontWeight: 600, marginBottom: '12px' }}>{editingId ? 'Editar produto' : 'Novo produto'}</div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{ flex: 3 }}>
              <label htmlFor="product-name">Nome</label>
              <input id="product-name" value={name} onChange={e => setName(e.target.value)} placeholder={t.namePlaceholder} />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="product-price">Preço (R$)</label>
              <input id="product-price" type="number" min={0} step={0.01} value={price} onChange={e => setPrice(e.target.value)} />
            </div>
          </div>

          {inventoryReady && <fieldset disabled={saving} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, marginTop: 20, minWidth: 0 }}>
            <legend style={{ padding: '0 8px', fontWeight: 700 }}>Apresentação e estoque</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 12 }}>
              <div><label htmlFor="product-presentation">Apresentação</label><select id="product-presentation" value={presentation} onChange={e => setPresentation(e.target.value)}>{PRESENTATIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
              <div><label htmlFor="product-volume">Volume / conteúdo</label><input id="product-volume" value={volume} onChange={e => setVolume(e.target.value)} maxLength={40} placeholder="350 ml, 2 L, 5 kg" /></div>
              <div><label htmlFor="product-units">Unidades por apresentação</label><input id="product-units" type="number" min="1" max="10000" step="1" value={units} onChange={e => setUnits(e.target.value)} /></div>
              <div><label htmlFor="product-sku">Código / SKU (opcional)</label><input id="product-sku" value={sku} onChange={e => setSku(e.target.value)} maxLength={60} /></div>
            </div>
            <label className="flex items-center gap-12" style={{ margin: '18px 0', cursor: 'pointer' }}><input type="checkbox" checked={stockEnabled} onChange={e => setStockEnabled(e.target.checked)} style={{ width: 'auto' }} />Controlar estoque deste produto</label>
            {stockEnabled && <>
              <label htmlFor="product-stock">Estoque compartilhado</label>
              <select id="product-stock" value={stockId} onChange={e => { setStockId(e.target.value); setStockCount(String(stocks.find(s => s.id === e.target.value)?.on_hand || 0)) }}><option value="new">Criar estoque para este produto</option>{stocks.map(s => <option key={s.id} value={s.id}>{s.name} · {s.on_hand - s.reserved} unidades livres</option>)}</select>
              <p className="text-muted" style={{ fontSize: 13, margin: '8px 0 14px' }}>Unidade, pack e fardo podem usar o mesmo estoque. Um pack de 6 reserva 6 unidades. O preço acima é o preço da apresentação inteira.</p>
              <label htmlFor="product-stock-count">Saldo físico total (em unidades-base)</label><input id="product-stock-count" type="number" min="0" step="1" value={stockCount} onChange={e => setStockCount(e.target.value)} />
              {stocks.find(s => s.id === stockId) && <p className="text-muted" style={{ fontSize: 13, marginTop: 8 }}>{stocks.find(s => s.id === stockId)!.reserved} unidades reservadas em pedidos. Ajustar este saldo afeta todas as apresentações vinculadas.</p>}
            </>}
          </fieldset>}

          {pro && (
            <>
              {categories.length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  <label>Categoria</label>
                  <select value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                    <option value="">Sem categoria</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              <div style={{ marginTop: '12px' }}>
                <label>Descrição</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)}
                  rows={2} maxLength={500} placeholder={t.descPlaceholder} />
              </div>

              <div style={{ marginTop: '12px' }}>
                <label>Foto</label>
                <div className="flex items-center gap-12">
                  {imageUrl && <img src={imageUrl} alt="" style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover' }} />}
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp"
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadImage(f) }} />
                  {uploading && <span className="text-muted">enviando...</span>}
                  {imageUrl && !uploading && <button className="secondary" style={{ padding: '4px 10px' }} onClick={() => { setImageUrl(''); if (fileRef.current) fileRef.current.value = '' }}>remover</button>}
                </div>
              </div>

              <label className="flex items-center gap-12" style={{ marginTop: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={soldOut} onChange={e => setSoldOut(e.target.checked)} style={{ width: 'auto' }} />
                <span>{t.soldOutLabel}</span>
              </label>
            </>
          )}

          <div className="flex items-center gap-12" style={{ marginTop: '16px' }}>
            <button className="primary" style={{ padding: '10px 20px' }} onClick={saveProduct} disabled={saving || uploading}>
              {saving ? '...' : editingId ? 'Salvar' : '+ Adicionar'}
            </button>
          </div>
        </div>


    </>}
    {!loading && !error && view === 'list' && <>
      {inventoryReady && stocks.length > 0 && <section className="card mb-24"><h2 style={{ fontSize: 18, marginBottom: 12 }}>Estoque compartilhado</h2><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>{stocks.map(s => <div key={s.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}><strong>{s.name}</strong><p style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>{s.on_hand - s.reserved} <span style={{ fontSize: 12, fontWeight: 400 }}>livres</span></p><small className="text-muted">{s.on_hand} no saldo físico · {s.reserved} reservadas</small></div>)}</div><p className="text-muted" style={{ fontSize: 12, marginTop: 12 }}>Saldos em unidades-base. Atualize a página para conferir novas reservas.</p></section>}
      <div className="module-filters"><div className="field"><label htmlFor="catalog-search">Buscar produto</label><input id="catalog-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome do produto ou serviço" /></div></div>
      {visibleProducts.length === 0 ? <div className="card module-empty"><strong>{products.length ? 'Nenhum produto encontrado' : 'Seu catálogo está começando'}</strong><p>{products.length ? 'Tente buscar por outro nome.' : 'Cadastre o primeiro item para exibi-lo na vitrine.'}</p></div> : <div className="card module-table-card"><div className="module-table-wrap"><table className="module-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Situação</th><th className="numeric">Preço</th><th /></tr></thead><tbody>{visibleProducts.map(p => <tr key={p.id}><td><div className="flex items-center gap-12">{p.image_url && <img src={p.image_url} alt="" width="40" height="40" style={{ objectFit: 'cover', borderRadius: 8 }} />}<div><strong>{p.name}</strong><small style={{ display: 'block', marginTop: 4 }}>{presentationLabel(p)}{p.sku ? ` · ${p.sku}` : ''}</small></div></div></td><td>{catName(p.category_id) || 'Sem categoria'}</td><td><span className={p.sold_out || p.available_quantity === 0 ? 'badge pending' : 'badge paid'}>{p.sold_out ? t.soldOutBadge : p.available_quantity === 0 ? 'Sem estoque' : 'Disponível'}</span></td><td className="numeric">{Number(p.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td><td><div className="catalog-row-actions"><a className="module-secondary" href={storeHref(`/products/${p.id}/editar`)}>Editar</a><details className="action-menu"><summary aria-label={`Mais ações para ${p.name}`}>···</summary><div>{pro && <button onClick={() => toggleSoldOut(p)}>{p.sold_out ? 'Disponibilizar item' : 'Marcar indisponível'}</button>}<button onClick={() => removeProduct(p.id)}>Remover do catálogo</button></div></details></div></td></tr>)}</tbody></table></div></div>}
    </>}
  </main>
}
