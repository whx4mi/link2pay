'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { OrderItem, Product } from '@/types'
import QrCode from '@/app/components/QrCode'

const emptyItem = (): OrderItem => ({ name: '', quantity: 1, unit_price: 0 })

export default function NewOrder() {
  const router = useRouter()
  const [customerName, setCustomerName] = useState('')
  const [customerContact, setCustomerContact] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [items, setItems] = useState<OrderItem[]>([emptyItem()])
  const [discount, setDiscount] = useState(0)
  const [expiresHours, setExpiresHours] = useState(24)
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['pix', 'credit_card', 'debit_card'])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ payment_link: string; whatsapp_message: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    fetch('/api/products')
      .then(r => r.json())
      .then(d => setProducts(Array.isArray(d) ? d : []))
      .catch(() => {})
  }, [])

  function addFromCatalog(id: string) {
    const p = products.find(x => x.id === id)
    if (!p) return
    setItems(prev => {
      const first = prev[0]
      const empty = prev.length === 1 && !first.name && first.unit_price === 0
      const base = empty ? [] : prev
      return [...base, { name: p.name, quantity: 1, unit_price: Number(p.price) }]
    })
  }

  const subtotal = items.reduce((a, i) => a + i.unit_price * i.quantity, 0)
  const total = Math.max(0, subtotal - discount)

  function updateItem(idx: number, field: keyof OrderItem, value: string | number) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item))
  }

  function addItem() { setItems(prev => [...prev, emptyItem()]) }
  function removeItem(idx: number) { setItems(prev => prev.filter((_, i) => i !== idx)) }

  function toggleMethod(method: string) {
    setPaymentMethods(prev =>
      prev.includes(method) ? prev.filter(m => m !== method) : [...prev, method]
    )
  }

  async function generate() {
    if (!customerName || items.some(i => !i.name || i.unit_price <= 0)) {
      alert('Preencha nome do cliente e todos os itens com valor.')
      return
    }
    setLoading(true)
    const res = await fetch('/api/create-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: customerName,
        customer_contact: customerContact,
        customer_email: customerEmail || undefined,
        items,
        discount: discount || undefined,
        payment_methods: paymentMethods,
        expires_hours: expiresHours
      })
    })
    setLoading(false)
    if (res.ok) {
      const data = await res.json()
      setResult(data)
    } else {
      const d = await res.json()
      alert(d.error || 'Erro ao gerar link')
    }
  }

  async function copyLink() {
    if (!result) return
    await navigator.clipboard.writeText(result.payment_link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (result) {
    return (
      <>
        <nav className="nav">
          <div className="nav-logo">Link<span>2</span>Pay</div>
          <div className="nav-links">
            <a href="/dashboard">Dashboard</a>
            <a href="/orders">Pedidos</a>
            <a href="/products">Produtos</a>
          </div>
        </nav>
        <div className="page" style={{ maxWidth: '600px' }}>
          <div className="success-banner">
            <h2>✅ Link gerado!</h2>
            <p className="text-muted">Envie para {customerName} pagar</p>
          </div>

          <div className="card mb-16">
            <label>Link de pagamento</label>
            <div className="link-box">
              <span className="url">{result.payment_link}</span>
              <button className="primary" style={{ whiteSpace: 'nowrap', padding: '6px 14px' }} onClick={copyLink}>
                {copied ? '✓ Copiado' : 'Copiar'}
              </button>
            </div>
          </div>

          <div className="card mb-16">
            <label>Valor total</label>
            <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent)', marginTop: '4px' }}>
              R$ {total.toFixed(2)}
            </div>
          </div>

          <div className="card mb-16" style={{ textAlign: 'center' }}>
            <label>QR Code do pagamento</label>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
              <QrCode value={result.payment_link} />
            </div>
          </div>

          <div className="flex gap-12">
            <a href={result.whatsapp_message} target="_blank" rel="noreferrer" style={{ flex: 1 }}>
              <button className="secondary" style={{ width: '100%', background: '#075E54', color: '#fff', borderColor: 'transparent' }}>
                📱 Abrir no WhatsApp
              </button>
            </a>
            <button className="secondary" style={{ flex: 1 }} onClick={() => router.push('/new-order')}>
              + Novo pedido
            </button>
          </div>

          <div style={{ marginTop: '16px', textAlign: 'center' }}>
            <a href="/orders" style={{ fontSize: '13px' }}>Ver todos os pedidos →</a>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/dashboard">Dashboard</a>
          <a href="/orders">Pedidos</a>
        </div>
      </nav>

      <div className="page" style={{ maxWidth: '700px' }}>
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Novo Pedido</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>Preencha os dados e gere o link de pagamento</div>
        </div>

        <div className="card mb-16">
          <div style={{ fontWeight: 600, marginBottom: '16px' }}>Cliente</div>
          <div className="row">
            <div className="field">
              <label>Nome *</label>
              <input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="João Silva" />
            </div>
            <div className="field">
              <label>Contato (WhatsApp/email)</label>
              <input value={customerContact} onChange={e => setCustomerContact(e.target.value)} placeholder="(45) 99999-9999" />
            </div>
          </div>
          <div className="field">
            <label>Email do cliente (para recibo, opcional)</label>
            <input type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="cliente@email.com" />
          </div>
        </div>

        <div className="card mb-16">
          <div className="flex justify-between items-center mb-16">
            <span style={{ fontWeight: 600 }}>Itens do pedido</span>
            <button className="secondary" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={addItem}>
              + Item
            </button>
          </div>

          {products.length > 0 && (
            <div className="field" style={{ marginBottom: '14px' }}>
              <label>Adicionar do catálogo</label>
              <select
                value=""
                onChange={e => { if (e.target.value) { addFromCatalog(e.target.value) } }}
              >
                <option value="">Selecione um produto...</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name} — R$ {Number(p.price).toFixed(2)}</option>
                ))}
              </select>
            </div>
          )}

          {items.map((item, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', marginBottom: '10px' }}>
              <div style={{ flex: 3 }}>
                {idx === 0 && <label>Descrição</label>}
                <input value={item.name} onChange={e => updateItem(idx, 'name', e.target.value)} placeholder="Nome do item" />
              </div>
              <div style={{ flex: 1 }}>
                {idx === 0 && <label>Qtd</label>}
                <input type="number" min={1} value={item.quantity} onChange={e => updateItem(idx, 'quantity', Number(e.target.value))} />
              </div>
              <div style={{ flex: 2 }}>
                {idx === 0 && <label>Valor unit. (R$)</label>}
                <input type="number" min={0} step={0.01} value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', Number(e.target.value))} />
              </div>
              <div>
                {idx === 0 && <label style={{ visibility: 'hidden' }}>x</label>}
                <button
                  className="danger"
                  style={{ padding: '10px 12px', opacity: items.length === 1 ? 0.3 : 1 }}
                  disabled={items.length === 1}
                  onClick={() => removeItem(idx)}
                >✕</button>
              </div>
            </div>
          ))}

          <hr className="divider" />

          <div className="row">
            <div className="field">
              <label>Desconto (R$)</label>
              <input type="number" min={0} step={0.01} value={discount} onChange={e => setDiscount(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Validade do link</label>
              <select value={expiresHours} onChange={e => setExpiresHours(Number(e.target.value))}>
                <option value={6}>6 horas</option>
                <option value={12}>12 horas</option>
                <option value={24}>24 horas</option>
                <option value={48}>48 horas</option>
                <option value={72}>72 horas</option>
              </select>
            </div>
          </div>

          <div style={{ textAlign: 'right', fontSize: '20px', fontWeight: 700, color: 'var(--accent)' }}>
            Total: R$ {total.toFixed(2)}
          </div>
        </div>

        <div className="card mb-24">
          <div style={{ fontWeight: 600, marginBottom: '12px' }}>Métodos de pagamento aceitos</div>
          <div className="checkbox-group">
            {[
              { id: 'pix', label: '⚡ PIX' },
              { id: 'credit_card', label: '💳 Crédito' },
              { id: 'debit_card', label: '🏦 Débito' }
            ].map(m => (
              <label key={m.id} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={paymentMethods.includes(m.id)}
                  onChange={() => toggleMethod(m.id)}
                />
                {m.label}
              </label>
            ))}
          </div>
        </div>

        <button
          className="primary"
          style={{ width: '100%', padding: '14px', fontSize: '16px' }}
          onClick={generate}
          disabled={loading}
        >
          {loading ? 'Gerando link...' : '🔗 Gerar Link de Pagamento'}
        </button>
      </div>
    </>
  )
}
