'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

interface VitrineProduct { id: string; name: string; price: number }
interface VitrineStore { name: string; whatsapp: string | null; slug: string }

function waLink(whatsapp: string, storeName: string) {
  const digits = whatsapp.replace(/\D/g, '')
  const phone = digits.startsWith('55') ? digits : `55${digits}`
  const text = encodeURIComponent(`Olá! Vi a vitrine da ${storeName} e quero fazer um pedido.`)
  return `https://wa.me/${phone}?text=${text}`
}

export default function Vitrine() {
  const { slug } = useParams()
  const [store, setStore] = useState<VitrineStore | null>(null)
  const [products, setProducts] = useState<VitrineProduct[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/public/store/${slug}`)
      .then(r => r.json())
      .then(d => {
        if (!d?.error) { setStore(d.store); setProducts(d.products || []) }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [slug])

  if (loading) return <div className="text-muted" style={{ padding: '40px', textAlign: 'center' }}>Carregando...</div>
  if (!store) return <div className="text-danger" style={{ padding: '40px', textAlign: 'center' }}>Loja não encontrada.</div>

  return (
    <div className="page" style={{ maxWidth: '560px', marginTop: '32px' }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 700 }}>{store.name}</h1>
        <div className="text-muted" style={{ marginTop: '4px' }}>Catálogo</div>
      </div>

      <div className="card mb-16">
        {products.length === 0 ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '24px' }}>Catálogo em breve.</div>
        ) : (
          products.map((p, i) => (
            <div key={p.id} className="flex justify-between" style={{ padding: '12px 0', borderBottom: i < products.length - 1 ? '1px solid var(--border)' : 'none' }}>
              <span style={{ fontWeight: 600 }}>{p.name}</span>
              <span style={{ color: 'var(--accent)', fontWeight: 700 }}>R$ {Number(p.price).toFixed(2)}</span>
            </div>
          ))
        )}
      </div>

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
