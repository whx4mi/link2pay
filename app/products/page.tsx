'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Product } from '@/types'

export default function Products() {
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [price, setPrice] = useState(0)
  const [saving, setSaving] = useState(false)

  async function load() {
    const r = await fetch('/api/products')
    const data = await r.json()
    setProducts(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  async function addProduct() {
    if (!name || price <= 0) {
      alert('Preencha nome e preço do produto.')
      return
    }
    setSaving(true)
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, price })
    })
    setSaving(false)
    if (res.ok) {
      setName('')
      setPrice(0)
      load()
    } else {
      const d = await res.json()
      alert(d.error || 'Erro ao salvar')
    }
  }

  async function removeProduct(id: string) {
    if (!confirm('Remover este produto do catálogo?')) return
    await fetch(`/api/products/${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/dashboard">Dashboard</a>
          <a href="/orders">Pedidos</a>
          <a href="/products">Produtos</a>
          <a href="/settings">Config</a>
          <button className="secondary" onClick={logout} style={{ padding: '6px 14px' }}>Sair</button>
        </div>
      </nav>

      <div className="page" style={{ maxWidth: '680px' }}>
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Catálogo de produtos</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>
            Cadastre seus produtos/serviços pra reusar nos pedidos.
          </div>
        </div>

        <div className="card mb-24">
          <div style={{ fontWeight: 600, marginBottom: '12px' }}>Novo produto</div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <div style={{ flex: 3 }}>
              <label>Nome</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="X-Burguer" />
            </div>
            <div style={{ flex: 1 }}>
              <label>Preço (R$)</label>
              <input type="number" min={0} step={0.01} value={price} onChange={e => setPrice(Number(e.target.value))} />
            </div>
            <button className="primary" style={{ padding: '10px 16px' }} onClick={addProduct} disabled={saving}>
              {saving ? '...' : '+ Add'}
            </button>
          </div>
        </div>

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
                <div style={{ fontWeight: 600 }}>{p.name}</div>
                <div className="flex items-center gap-12">
                  <span style={{ fontWeight: 700 }}>R$ {Number(p.price).toFixed(2)}</span>
                  <button className="danger" style={{ padding: '6px 10px' }} onClick={() => removeProduct(p.id)}>✕</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
