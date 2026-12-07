'use client'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Product, Category } from '@/types'
import { normalizeStoreSegment, type StoreSegment } from '@/lib/segments'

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

export default function Products() {
  const { managed, storeFetch, storeHref } = useStoreWorkspace()
  const router = useRouter()
  const [pro, setPro] = useState(false)
  const [segment, setSegment] = useState('outros')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)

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

  async function load() {
    const [s, p, c] = await Promise.all([
      storeFetch('/api/store').then(r => r.json()).catch(() => ({})),
      storeFetch('/api/products').then(r => r.json()).catch(() => []),
      storeFetch('/api/categories').then(r => r.json()).catch(() => []),
    ])
    setPro(managed || isPro(s?.store ?? null))
    setSegment(s?.store?.segment || 'outros')
    setProducts(Array.isArray(p) ? p : [])
    setCategories(Array.isArray(c) ? c : [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  function resetForm() {
    setEditingId(null)
    setName(''); setPrice(''); setCategoryId(''); setDescription(''); setImageUrl(''); setSoldOut(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function editProduct(p: Product) {
    setEditingId(p.id)
    setName(p.name)
    setPrice(String(p.price))
    setCategoryId(p.category_id || '')
    setDescription(p.description || '')
    setImageUrl(p.image_url || '')
    setSoldOut(!!p.sold_out)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveProduct() {
    const priceNum = Number(price)
    if (!name || !Number.isFinite(priceNum) || priceNum <= 0) {
      alert('Preencha nome e preço do produto.')
      return
    }
    setSaving(true)
    const payload: Record<string, unknown> = { name, price: priceNum }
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
    if (res.ok) { resetForm(); load() }
    else { const d = await res.json(); alert(d.error || 'Erro ao salvar') }
  }

  async function uploadImage(file: File) {
    setUploading(true)
    const fd = new FormData()
    fd.append('file', file)
    const res = await storeFetch('/api/products/upload', { method: 'POST', body: fd })
    setUploading(false)
    if (res.ok) { const d = await res.json(); setImageUrl(d.url) }
    else { const d = await res.json(); alert(d.error || 'Erro no upload') }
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

  return (
    <>
      {!managed && <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/dashboard">Dashboard</a>
          <a href="/orders">Pedidos</a>
          <a href={storeHref("/products")}>Produtos</a>
          <a href={storeHref("/settings")}>Config</a>
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>}

      <div className="page" style={{ maxWidth: '720px' }}>
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>{t.pageTitle}</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>
            {t.pageSub}
          </div>
        </div>

        {!pro && (
          <div className="card mb-24" style={{ borderLeft: '3px solid var(--accent)' }}>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>✨ Recurso Pro</div>
            <div className="text-muted" style={{ fontSize: '14px' }}>
              Categorias, fotos e descrições fazem parte do plano Pro. No Free você cadastra produtos com nome e preço.
              Fale com a gente para liberar o cardápio completo.
            </div>
          </div>
        )}

        {/* Categorias (Pro) */}
        {pro && (
          <div className="card mb-24">
            <div style={{ fontWeight: 600, marginBottom: '12px' }}>Categorias</div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: categories.length ? '12px' : 0 }}>
              <input value={newCat} onChange={e => setNewCat(e.target.value)} placeholder={t.catPlaceholder}
                onKeyDown={e => { if (e.key === 'Enter') addCategory() }} />
              <button className="primary" style={{ padding: '10px 16px' }} onClick={addCategory}>+ Add</button>
            </div>
            {categories.map((c, i) => (
              <div key={c.id} className="order-row">
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="flex items-center gap-12">
                  <button className="secondary" style={{ padding: '4px 8px' }} disabled={i === 0} onClick={() => moveCategory(i, -1)}>↑</button>
                  <button className="secondary" style={{ padding: '4px 8px' }} disabled={i === categories.length - 1} onClick={() => moveCategory(i, 1)}>↓</button>
                  <button className="secondary" style={{ padding: '4px 10px' }} onClick={() => renameCategory(c)}>Renomear</button>
                  <button className="danger" style={{ padding: '4px 10px' }} onClick={() => deleteCategory(c)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Form de produto */}
        <div className="card mb-24">
          <div style={{ fontWeight: 600, marginBottom: '12px' }}>{editingId ? 'Editar produto' : 'Novo produto'}</div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{ flex: 3 }}>
              <label>Nome</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder={t.namePlaceholder} />
            </div>
            <div style={{ flex: 1 }}>
              <label>Preço (R$)</label>
              <input type="number" min={0} step={0.01} value={price} onChange={e => setPrice(e.target.value)} />
            </div>
          </div>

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
            {editingId && <button className="secondary" style={{ padding: '10px 16px' }} onClick={resetForm}>Cancelar</button>}
          </div>
        </div>

        {/* Lista */}
        <div className="card">
          {loading ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Carregando...</div>
          ) : products.length === 0 ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>
              Nenhum produto ainda. Cadastre o primeiro acima.
            </div>
          ) : (
            products.map(p => (
              <div key={p.id} className="order-row">
                <div className="flex items-center gap-12">
                  {p.image_url && <img src={p.image_url} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover' }} />}
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {p.name} {p.sold_out && <span className="badge pending" style={{ marginLeft: 6 }}>{t.soldOutBadge}</span>}
                    </div>
                    {pro && (catName(p.category_id) || p.description) && (
                      <div className="text-muted" style={{ fontSize: '12px' }}>
                        {catName(p.category_id)}{catName(p.category_id) && p.description ? ' · ' : ''}{p.description}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-12">
                  <span style={{ fontWeight: 700 }}>R$ {Number(p.price).toFixed(2)}</span>
                  {pro && <button className="secondary" style={{ padding: '4px 8px' }} onClick={() => toggleSoldOut(p)} title="esgotado">{p.sold_out ? '↻' : '⊘'}</button>}
                  <button className="secondary" style={{ padding: '4px 10px' }} onClick={() => editProduct(p)}>Editar</button>
                  <button className="danger" style={{ padding: '4px 10px' }} onClick={() => removeProduct(p.id)}>✕</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
