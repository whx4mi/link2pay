'use client'
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'

interface VitrineProduct {
  id: string; name: string; price: number
  description?: string | null; image_url?: string | null
  category_id?: string | null; sold_out?: boolean
}
interface VitrineCategory { id: string; name: string }
interface VitrineStore { name: string; whatsapp: string | null; slug: string }

function waLink(whatsapp: string, storeName: string) {
  const digits = whatsapp.replace(/\D/g, '')
  const phone = digits.startsWith('55') ? digits : `55${digits}`
  const text = encodeURIComponent(`Olá! Vi a vitrine da ${storeName} e quero fazer um pedido.`)
  return `https://wa.me/${phone}?text=${text}`
}

function ProductRow({ p }: { p: VitrineProduct }) {
  return (
    <div className="flex" style={{ gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--border)', opacity: p.sold_out ? 0.55 : 1 }}>
      {p.image_url && (
        <img src={p.image_url} alt={p.name} style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
      )}
      <div style={{ flex: 1 }}>
        <div className="flex justify-between" style={{ gap: '8px' }}>
          <span style={{ fontWeight: 600 }}>
            {p.name}{p.sold_out && <span className="badge pending" style={{ marginLeft: 6, fontSize: 11 }}>esgotado</span>}
          </span>
          <span style={{ color: 'var(--accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {Number(p.price).toFixed(2)}</span>
        </div>
        {p.description && (
          <div className="text-muted" style={{ fontSize: '13px', marginTop: '2px' }}>{p.description}</div>
        )}
      </div>
    </div>
  )
}

export default function Vitrine() {
  const { slug } = useParams()
  const [store, setStore] = useState<VitrineStore | null>(null)
  const [products, setProducts] = useState<VitrineProduct[]>([])
  const [categories, setCategories] = useState<VitrineCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')

  useEffect(() => {
    fetch(`/api/public/store/${slug}`)
      .then(r => r.json())
      .then(d => {
        if (!d?.error) { setStore(d.store); setProducts(d.products || []); setCategories(d.categories || []) }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [slug])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return products
    return products.filter(p =>
      p.name.toLowerCase().includes(term) || (p.description || '').toLowerCase().includes(term))
  }, [products, q])

  // Agrupa por categoria (na ordem das categorias) + "Outros" pros sem categoria.
  const groups = useMemo(() => {
    if (categories.length === 0) return [{ id: '', name: '', items: filtered }]
    const result = categories.map(c => ({ id: c.id, name: c.name, items: filtered.filter(p => p.category_id === c.id) }))
    const orphans = filtered.filter(p => !p.category_id || !categories.some(c => c.id === p.category_id))
    if (orphans.length) result.push({ id: '_outros', name: 'Outros', items: orphans })
    return result.filter(g => g.items.length > 0)
  }, [categories, filtered])

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!store) return <div className="text-danger" style={{ padding: '40px', textAlign: 'center' }}>Loja não encontrada.</div>

  return (
    <div className="page" style={{ maxWidth: '560px', marginTop: '32px' }}>
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 700 }}>{store.name}</h1>
        <div className="text-muted" style={{ marginTop: '4px' }}>Cardápio</div>
      </div>

      {products.length > 3 && (
        <div className="mb-16">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 Buscar no cardápio..." />
        </div>
      )}

      {products.length === 0 ? (
        <div className="card mb-16"><div className="text-muted" style={{ textAlign: 'center', padding: '24px' }}>Cardápio em breve.</div></div>
      ) : filtered.length === 0 ? (
        <div className="card mb-16"><div className="text-muted" style={{ textAlign: 'center', padding: '24px' }}>Nada encontrado para "{q}".</div></div>
      ) : (
        groups.map(g => (
          <div key={g.id || 'all'} className="card mb-16">
            {g.name && <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>{g.name}</div>}
            {g.items.map(p => <ProductRow key={p.id} p={p} />)}
          </div>
        ))
      )}

      {store.whatsapp && (
        <a href={waLink(store.whatsapp, store.name)} target="_blank" rel="noreferrer">
          <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px', background: '#075E54', borderColor: 'transparent' }}>
            📱 Fazer pedido no WhatsApp
          </button>
        </a>
      )}

      <div style={{ textAlign: 'center', marginTop: '24px' }}>
        <span className="text-muted" style={{ fontSize: '12px' }}>feito com Link<span style={{ color: 'var(--accent)' }}>2</span>Pay</span>
      </div>
    </div>
  )
}
