'use client'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DIAS, type BusinessHours, type Faixa } from '@/lib/hours'
import { SEGMENTS } from '@/lib/segments'
import { defaultDeliverySettings, parseDeliverySettings } from '@/lib/delivery'
import DeliverySettingsEditor from '@/app/components/DeliverySettingsEditor'
import SettingsTabs from '@/app/components/SettingsTabs'

// Normaliza igual ao slugify do servidor, para o preview ao vivo.
function normalizeSlug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export default function Settings() {
  const { managed, storeFetch, storeHref } = useStoreWorkspace()
  const router = useRouter()
  const [name, setName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [notifyEmail, setNotifyEmail] = useState('')
  const [mpToken, setMpToken] = useState('')
  const [hasToken, setHasToken] = useState(false)
  const [plan, setPlan] = useState('free')
  const [slug, setSlug] = useState('')
  const [savedSlug, setSavedSlug] = useState('')
  const [segment, setSegment] = useState('outros')
  const [logoUrl, setLogoUrl] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [accentColor, setAccentColor] = useState('#00e096')
  const [selfservice, setSelfservice] = useState(true)
  const [payOnDelivery, setPayOnDelivery] = useState(true)
  const [openAmount, setOpenAmount] = useState(false)
  const [openAmountLabel, setOpenAmountLabel] = useState('')
  const [hours, setHours] = useState<BusinessHours>({})
  const [deliverySettings, setDeliverySettings] = useState(defaultDeliverySettings)
  const [deliveryPricingAvailable, setDeliveryPricingAvailable] = useState(false)
  const [uploading, setUploading] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    storeFetch('/api/store')
      .then(r => r.json())
      .then(d => {
        if (d.store) {
          setName(d.store.name || '')
          setWhatsapp(d.store.whatsapp || '')
          setNotifyEmail(d.store.notify_email || '')
          setHasToken(!!d.store.has_mp_token)
          setPlan(d.store.plan || 'free')
          setSlug(d.store.slug || '')
          setSavedSlug(d.store.slug || '')
          setSegment(d.store.segment || 'outros')
          setLogoUrl(d.store.logo_url || '')
          setCoverUrl(d.store.cover_url || '')
          setAccentColor(d.store.accent_color || '#00e096')
          setSelfservice(d.store.selfservice_enabled ?? true)
          setPayOnDelivery(d.store.pay_on_delivery_enabled ?? true)
          setOpenAmount(d.store.open_amount_enabled ?? false)
          setOpenAmountLabel(d.store.open_amount_label || '')
          setHours((d.store.business_hours as BusinessHours) || {})
          setDeliverySettings(parseDeliverySettings(d.store.delivery_settings))
          setDeliveryPricingAvailable(d.store.delivery_pricing_available ?? Object.prototype.hasOwnProperty.call(d.store, 'delivery_settings'))
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  async function uploadImage(kind: 'logo' | 'cover', file: File) {
    setUploading(kind)
    setError('')
    const fd = new FormData()
    fd.append('file', file)
    const res = await storeFetch('/api/products/upload', { method: 'POST', body: fd })
    setUploading('')
    const d = await res.json()
    if (res.ok && d.url) {
      if (kind === 'logo') setLogoUrl(d.url)
      else setCoverUrl(d.url)
    } else {
      setError(d.error || 'Falha no upload da imagem')
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  function setFaixa(dia: string, i: number, campo: keyof Faixa, val: string) {
    setHours(prev => {
      const arr = [...(prev[dia] || [])]
      arr[i] = { ...arr[i], [campo]: val }
      return { ...prev, [dia]: arr }
    })
  }
  function addFaixa(dia: string) {
    setHours(prev => ({ ...prev, [dia]: [...(prev[dia] || []), { open: '18:00', close: '23:00' }] }))
  }
  function rmFaixa(dia: string, i: number) {
    setHours(prev => ({ ...prev, [dia]: (prev[dia] || []).filter((_, j) => j !== i) }))
  }

  async function save() {
    if (!name) { setError('O nome da loja é obrigatório.'); return }
    let delivery
    try { delivery = parseDeliverySettings(deliverySettings) }
    catch (e) { setError(e instanceof Error ? e.message : 'Revise a configuração de entrega.'); return }
    setSaving(true)
    setError('')
    setMsg('')
    const body: Record<string, unknown> = {
      name, whatsapp, notify_email: notifyEmail,
      segment,
      logo_url: logoUrl, cover_url: coverUrl, accent_color: accentColor,
      selfservice_enabled: selfservice,
      pay_on_delivery_enabled: payOnDelivery,
      open_amount_enabled: openAmount,
      open_amount_label: openAmountLabel,
      business_hours: hours,
    }
    if (deliveryPricingAvailable) body.delivery_settings = delivery
    if (mpToken) body.mp_access_token = mpToken
    if (slug.trim()) body.slug = slug
    const res = await storeFetch('/api/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    setSaving(false)
    if (res.ok) {
      setMsg('Salvo com sucesso!')
      if (slug.trim()) { const normalized = normalizeSlug(slug); setSlug(normalized); setSavedSlug(normalized) }
      if (mpToken) { setHasToken(true); setMpToken('') }
    } else {
      const d = await res.json()
      setError(d.error || 'Erro ao salvar')
    }
  }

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

      <div className="page" style={{ maxWidth: '560px' }}>
        <div className="mb-24">
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Configurações da loja</h1>
          <div className="text-muted" style={{ marginTop: '4px' }}>Edite os dados e atualize seu token do Mercado Pago.</div>
        </div>

        <SettingsTabs />

        {error && <div className="error-msg">{error}</div>}
        {msg && (
          <div style={{ background: 'rgba(0,224,150,0.1)', border: '1px solid var(--accent)', color: 'var(--accent)', padding: '10px 14px', borderRadius: 'var(--radius)', marginBottom: '12px', fontSize: '13px' }}>
            {msg}
          </div>
        )}

        {loading ? (
          <div className="text-muted" style={{ textAlign: 'center', padding: '32px' }}>Carregando...</div>
        ) : (
          <>
            <div className="card mb-16">
              <div className="flex justify-between items-center">
                <div>
                  <div style={{ fontWeight: 600 }}>Plano {plan === 'pro' ? 'Pro' : 'Free'}</div>
                  <div className="text-muted" style={{ fontSize: '13px', marginTop: '2px' }}>
                    {plan === 'pro' ? 'Links ilimitados.' : 'Até 10 links por mês. Fale com a gente para liberar o Pro.'}
                  </div>
                </div>
                <span className={`badge ${plan === 'pro' ? 'paid' : 'pending'}`}>{plan === 'pro' ? 'PRO' : 'FREE'}</span>
              </div>
              {savedSlug && (
                <div style={{ marginTop: '14px' }}>
                  <label>Sua vitrine pública</label>
                  <div className="link-box">
                    <span className="url">{(process.env.NEXT_PUBLIC_URL || '') + '/loja/' + savedSlug}</span>
                    <a href={`/loja/${savedSlug}`} target="_blank" rel="noreferrer">
                      <button className="secondary" style={{ whiteSpace: 'nowrap', padding: '6px 14px' }}>Abrir</button>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="card mb-16">
              <div className="field">
                <label>Nome da loja *</label>
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Lanchonete da Maria" />
              </div>
              <div className="field">
                <label>Link da vitrine (personalizado)</label>
                <input value={slug} onChange={e => setSlug(e.target.value)} placeholder="andreproducoes" />
                <div className="text-muted" style={{ fontSize: '12px', marginTop: '6px' }}>
                  Ficará: <span style={{ color: 'var(--accent)' }}>
                    {((typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_URL || '')))}/loja/{normalizeSlug(slug) || 'sualoja'}
                  </span>
                </div>
                <div className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                  ⚠️ Ao trocar o link, o endereço antigo deixa de funcionar. Avise quem já tem o link salvo.
                </div>
              </div>
              <div className="field">
                <label>WhatsApp</label>
                <input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="(45) 99999-9999" />
              </div>
              <div className="field">
                <label>Email para avisos de pagamento</label>
                <input type="email" value={notifyEmail} onChange={e => setNotifyEmail(e.target.value)} placeholder="voce@email.com" />
              </div>
              <div className="field">
                <label htmlFor="store-segment">Segmento</label>
                <select id="store-segment" value={segment} onChange={e => setSegment(e.target.value)}>
                  {SEGMENTS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
            </div>

            <div className="card mb-16">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Identidade da vitrine</div>
              <a href={storeHref("/settings/aparencia")} style={{ display: 'inline-block', margin: '8px 0 16px' }}>Escolher modelo e personalizar a vitrine →</a>
              <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                Logo e capa aparecem na vitrine. Para personalizar as cores de um modelo publicado, use o editor de aparência.
              </div>
              <div className="field">
                <label>Logo</label>
                <div className="flex items-center" style={{ gap: '12px' }}>
                  {logoUrl && <img src={logoUrl} alt="logo" style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover' }} />}
                  <input type="file" accept="image/*" disabled={uploading === 'logo'}
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadImage('logo', f) }} />
                  {logoUrl && <button className="secondary" style={{ padding: '6px 12px' }} onClick={() => setLogoUrl('')}>Remover</button>}
                </div>
                {uploading === 'logo' && <div className="text-muted" style={{ fontSize: 12, marginTop: 6 }}>Enviando...</div>}
              </div>
              <div className="field">
                <label>Capa</label>
                <div className="flex items-center" style={{ gap: '12px' }}>
                  {coverUrl && <img src={coverUrl} alt="capa" style={{ width: 96, height: 48, borderRadius: 8, objectFit: 'cover' }} />}
                  <input type="file" accept="image/*" disabled={uploading === 'cover'}
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadImage('cover', f) }} />
                  {coverUrl && <button className="secondary" style={{ padding: '6px 12px' }} onClick={() => setCoverUrl('')}>Remover</button>}
                </div>
                {uploading === 'cover' && <div className="text-muted" style={{ fontSize: 12, marginTop: 6 }}>Enviando...</div>}
              </div>
              <div className="field">
                <label>Cor de destaque</label>
                <div className="flex items-center" style={{ gap: '10px' }}>
                  <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)}
                    style={{ width: 48, height: 36, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }} />
                  <span className="text-muted" style={{ fontSize: 13 }}>{accentColor}</span>
                </div>
              </div>
            </div>

            <div className="card mb-16">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Pedidos na vitrine</div>
              <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                Deixe o cliente montar o pedido e pagar direto na sua vitrine.
              </div>
              <label className="flex items-center" style={{ gap: '10px', marginBottom: '10px', cursor: 'pointer' }}>
                <input type="checkbox" checked={selfservice} onChange={e => setSelfservice(e.target.checked)} />
                <span>Carrinho e checkout na vitrine</span>
              </label>
              <label className="flex items-center" style={{ gap: '10px', marginBottom: '10px', cursor: 'pointer' }}>
                <input type="checkbox" checked={payOnDelivery} onChange={e => setPayOnDelivery(e.target.checked)} />
                <span>Permitir &quot;pagar na entrega/retirada&quot;</span>
              </label>
              <label className="flex items-center" style={{ gap: '10px', marginBottom: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={openAmount} onChange={e => setOpenAmount(e.target.checked)} />
                <span>Botão de valor aberto (sinal, gorjeta, doação)</span>
              </label>
              {openAmount && (
                <div className="field" style={{ marginTop: '6px' }}>
                  <label>Texto do botão de valor aberto</label>
                  <input value={openAmountLabel} onChange={e => setOpenAmountLabel(e.target.value)} placeholder="Pagar um valor" />
                </div>
              )}
            </div>

            <div className="card mb-16">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Horário de funcionamento</div>
              <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                Defina os dias e horários. Fora deles, a vitrine mostra &quot;fechado&quot; e não aceita pedidos. Deixe um dia sem faixa = fechado.
              </div>
              {DIAS.map(dia => (
                <div key={dia.key} style={{ padding: '8px 0', borderBottom: '1px solid var(--border, #eee)' }}>
                  <div className="flex justify-between items-center">
                    <span style={{ fontWeight: 500, fontSize: 14 }}>{dia.label}</span>
                    <button className="secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => addFaixa(dia.key)}>+ faixa</button>
                  </div>
                  {(hours[dia.key] || []).length === 0 ? (
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>Fechado</div>
                  ) : (hours[dia.key] || []).map((f, i) => (
                    <div key={i} className="flex items-center" style={{ gap: 6, marginTop: 6 }}>
                      <input type="time" value={f.open} onChange={e => setFaixa(dia.key, i, 'open', e.target.value)} style={{ width: 'auto', padding: '4px 8px' }} />
                      <span className="text-muted">às</span>
                      <input type="time" value={f.close} onChange={e => setFaixa(dia.key, i, 'close', e.target.value)} style={{ width: 'auto', padding: '4px 8px' }} />
                      <button className="danger" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => rmFaixa(dia.key, i)}>✕</button>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {deliveryPricingAvailable ? <DeliverySettingsEditor value={deliverySettings} onChange={setDeliverySettings} /> : <div className="card mb-16"><p>As configurações de frete por área aguardam ativação. Fale com o suporte para habilitar esse recurso.</p></div>}

            <div className="card mb-24">
              <div style={{ fontWeight: 600, marginBottom: '8px' }}>Conta Mercado Pago</div>
              <div className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                {hasToken ? '✓ Token configurado. Preencha abaixo só se quiser substituí-lo.' : 'Cole o Access Token de produção da sua conta.'}
              </div>
              <div className="field">
                <label>Access Token {hasToken ? '(novo)' : '*'}</label>
                <input value={mpToken} onChange={e => setMpToken(e.target.value)} placeholder="APP_USR-..." />
              </div>
            </div>

            <button className="primary" style={{ width: '100%', padding: '14px', fontSize: '16px' }} onClick={save} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
