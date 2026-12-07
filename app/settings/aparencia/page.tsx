'use client'
import { useStoreWorkspace } from '@/app/components/StoreWorkspace'
import { useEffect, useState } from 'react'
import { STOREFRONT_TEMPLATES, defaultStorefrontTheme, parseStorefrontTheme, type StorefrontTheme, type StorefrontTemplate, type StorefrontSection } from '@/lib/storefrontTheme'
import { StorefrontLayout, StorefrontShell, StorefrontProductGroup, StorefrontProduct, type StorefrontBrand, type StorefrontProductData } from '@/app/components/storefront/Storefront'
import styles from './appearance.module.css'
import SettingsTabs from '@/app/components/SettingsTabs'

interface EditorData {
  draft: StorefrontTheme; published: StorefrontTheme; revision: number; has_published: boolean
  store: StorefrontBrand & { slug: string; segment: string }
  products: StorefrontProductData[]; categories: { id: string; name: string }[]
}
const SECTION_LABEL: Record<StorefrontSection, string> = { intro: 'Apresentação', catalog: 'Catálogo', about: 'Sobre a loja', contact: 'Contato' }
const SECTION_KEYS: StorefrontSection[] = ['intro', 'catalog', 'about', 'contact']

export default function AppearanceEditor() {
  const { storeFetch, storeHref } = useStoreWorkspace()
  const [data, setData] = useState<EditorData | null>(null)
  const [theme, setTheme] = useState<StorefrontTheme>(defaultStorefrontTheme)
  const [savedDraft, setSavedDraft] = useState<StorefrontTheme>(defaultStorefrontTheme)
  const [published, setPublished] = useState<StorefrontTheme>(defaultStorefrontTheme)
  const [revision, setRevision] = useState(0)
  const [loadKey, setLoadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [mobile, setMobile] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(''); setMessage('')
    storeFetch('/api/storefront', { cache: 'no-store', signal: controller.signal })
      .then(async res => { const value = await res.json(); if (!res.ok) throw new Error(value.error || 'Não foi possível carregar o editor.'); return value as EditorData })
      .then(value => {
        if (controller.signal.aborted) return
        setData(value); setTheme(value.draft); setSavedDraft(value.draft); setPublished(value.published); setRevision(value.revision)
      })
      .catch(e => { if (!controller.signal.aborted) setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [loadKey])

  function patch(change: Partial<StorefrontTheme>) { setTheme(t => ({ ...t, ...change })); setMessage('') }
  function chooseTemplate(id: StorefrontTemplate) {
    const next = defaultStorefrontTheme(id)
    patch({ ...next, subtitle: theme.subtitle, about: theme.about })
  }
  function moveSection(index: number, direction: number) {
    const sections = [...theme.sections]
    const next = index + direction
    if (next < 0 || next >= sections.length) return
    ;[sections[index], sections[next]] = [sections[next], sections[index]]
    patch({ sections })
  }
  async function save(action: 'draft' | 'publish') {
    let canonical
    try { canonical = parseStorefrontTheme(theme) }
    catch (e) { setError(e instanceof Error ? e.message : 'Revise a aparência.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      const res = await storeFetch('/api/storefront', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, revision, theme: canonical }) })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Não foi possível salvar.')
      setRevision(result.revision); setTheme(canonical); setSavedDraft(canonical)
      if (action === 'publish') setPublished(canonical)
      setMessage(action === 'publish' ? 'Aparência publicada! Sua vitrine já usa este visual.' : 'Rascunho salvo. A vitrine publicada continua com o visual anterior.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.') }
    finally { setSaving(false) }
  }
  const dirty = JSON.stringify(theme) !== JSON.stringify(savedDraft)
  const unpublished = JSON.stringify(theme) !== JSON.stringify(published)
  const examples = data?.products.slice(0, 8) || []
  const groups = data?.categories.map(c => ({ ...c, items: examples.filter(p => p.category_id === c.id) })).filter(c => c.items.length) || []
  const others = examples.filter(p => !data?.categories.some(c => c.id === p.category_id))
  if (others.length) groups.push({ id: '_others', name: groups.length ? 'Outros' : '', items: others })
  const catalogTitle = data?.store.segment === 'food' ? 'Cardápio' : data?.store.segment === 'servicos' ? 'Serviços' : data?.store.segment === 'conveniencia' ? 'Catálogo de conveniência' : 'Catálogo'

  return <main className={styles.page}>
    <div className={styles.heading}><div><a href={storeHref("/settings")}>← Configurações da loja</a><h1>Aparência da vitrine</h1><p>Escolha como seus clientes conhecem e compram seus produtos.</p></div>{data && <a href={`/loja/${data.store.slug}`} target="_blank" rel="noreferrer">Abrir vitrine publicada ↗</a>}</div>
    <SettingsTabs />
    {error && <div className="error-msg" role="alert">{error}<div><button className="secondary" disabled={saving} onClick={() => setLoadKey(k => k + 1)}>Recarregar editor</button></div></div>}
    {message && <div className={styles.notice} role="status">{message}</div>}
    {loading ? <p role="status">Carregando aparência...</p> : data && <>
      <div className={styles.actions}>
        <button className="secondary" disabled={saving || !dirty} onClick={() => save('draft')}>{saving ? 'Salvando...' : 'Salvar rascunho'}</button>
        <button className="primary" disabled={saving || !unpublished} onClick={() => save('publish')}>Publicar aparência</button>
        <button className="secondary" disabled={saving} onClick={() => { setTheme(published); setMessage('Visual publicado restaurado na prévia.'); setError('') }}>Restaurar publicado na prévia</button>
      </div>
      <p className={styles.notice}>{dirty ? 'Alterações ainda não salvas. ' : 'Rascunho salvo. '}{unpublished ? 'A prévia tem mudanças que ainda não estão na vitrine.' : 'A prévia corresponde ao visual publicado.'}</p>
      <div className={styles.layout}>
        <div className={styles.panel}>
          <fieldset className={styles.fieldset} disabled={saving}><legend>Modelo da loja</legend><div className={styles.templates}>
            {STOREFRONT_TEMPLATES.map(t => <button key={t.id} type="button" className={styles.template} aria-label={`Escolher ${t.name}`} aria-pressed={theme.template === t.id} onClick={() => chooseTemplate(t.id)}><strong>{t.name}</strong><span>{t.description}</span>{(t.segments as readonly string[]).includes(data.store.segment) && <em>Recomendado para seu segmento</em>}</button>)}
          </div><p style={{ marginTop: 12 }}>Você pode escolher qualquer modelo. Produtos e pedidos são preservados.</p></fieldset>
          <fieldset className={styles.fieldset} disabled={saving}><legend>Cores e estilo</legend>
            <div className={styles.actions}><button type="button" className="secondary" onClick={() => patch({ colors: { ...theme.colors, background: '#f5f5f2', surface: '#ffffff', text: '#242b2c' } })}>Base clara</button><button type="button" className="secondary" onClick={() => patch({ colors: { ...theme.colors, background: '#0a0a0a', surface: '#141414', text: '#e8e8e8' } })}>Base escura</button></div>
            <div className={styles.fields}>{([['accent', 'Destaque'], ['background', 'Fundo'], ['surface', 'Cartões'], ['text', 'Texto']] as const).map(([key, label]) => <label key={key} className={styles.field}><span>{label}</span><span className={styles.color}><input type="color" aria-label={`Cor de ${label.toLowerCase()}`} value={theme.colors[key]} onChange={e => patch({ colors: { ...theme.colors, [key]: e.target.value } })} /><code>{theme.colors[key]}</code></span></label>)}</div>
            <label className={styles.field}><span>Fonte</span><select value={theme.font} onChange={e => patch({ font: e.target.value as StorefrontTheme['font'] })}><option value="sans">Sem serifa · moderna</option><option value="serif">Com serifa · editorial</option><option value="mono">Monoespaçada · original</option></select></label>
            <label className={styles.field}><span>Organização dos produtos</span><select value={theme.layout} onChange={e => patch({ layout: e.target.value as StorefrontTheme['layout'] })}><option value="list">Lista com detalhes</option><option value="grid">Grade com fotos grandes</option><option value="compact">Grade compacta</option></select></label>
            <label className={styles.field}><span>Formato das fotos</span><select value={theme.image_ratio} onChange={e => patch({ image_ratio: e.target.value as StorefrontTheme['image_ratio'] })}><option value="square">Quadrado</option><option value="portrait">Retrato</option><option value="landscape">Paisagem</option></select></label>
            <label className={styles.field}><span>Arredondamento: {theme.radius}px</span><input type="range" min="0" max="24" value={theme.radius} onChange={e => patch({ radius: Number(e.target.value) })} /></label>
            <p>O contraste do texto é verificado antes de salvar.</p>
          </fieldset>
          <fieldset className={styles.fieldset} disabled={saving}><legend>Textos e imagens</legend>
            <label className={styles.field}><span>Título de apresentação</span><input maxLength={80} value={theme.title} onChange={e => patch({ title: e.target.value })} /></label>
            <label className={styles.field}><span>Mensagem de apresentação</span><textarea maxLength={280} rows={3} value={theme.subtitle} onChange={e => patch({ subtitle: e.target.value })} /></label>
            <label className={styles.field}><span>Sobre a loja</span><textarea maxLength={1200} rows={4} value={theme.about} onChange={e => patch({ about: e.target.value })} /></label>
            {([['show_cover', 'Mostrar capa'], ['show_images', 'Mostrar fotos dos produtos'], ['show_descriptions', 'Mostrar descrições'], ['show_categories', 'Mostrar navegação de categorias'], ['show_hours', 'Mostrar aberto/fechado']] as const).map(([key, label]) => <label key={key} className={styles.check}><input type="checkbox" checked={theme[key]} onChange={e => patch({ [key]: e.target.checked })} /><span>{label}</span></label>)}
            <a href={storeHref("/settings")}>Alterar logo e capa nas configurações</a>
          </fieldset>
          <fieldset className={styles.fieldset} disabled={saving}><legend>Seções e ordem</legend>
            {theme.sections.map((section, index) => <div className={styles.sectionRow} key={section}><span>{SECTION_LABEL[section]}</span><button type="button" className="secondary" aria-label={`Subir ${SECTION_LABEL[section]}`} disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button><button type="button" className="secondary" aria-label={`Descer ${SECTION_LABEL[section]}`} disabled={index === theme.sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>{section !== 'catalog' && <button type="button" className="secondary" aria-label={`Ocultar ${SECTION_LABEL[section]}`} onClick={() => patch({ sections: theme.sections.filter(s => s !== section) })}>Ocultar</button>}</div>)}
            {SECTION_KEYS.filter(s => !theme.sections.includes(s)).map(section => <button key={section} type="button" className="secondary" style={{ margin: '6px 6px 0 0' }} onClick={() => patch({ sections: [...theme.sections, section] })}>+ {SECTION_LABEL[section]}</button>)}
          </fieldset>
        </div>
        <div className={styles.preview}>
          <div className={styles.previewBar}><strong>Prévia · compra desativada</strong><div><button className={mobile ? 'primary' : 'secondary'} aria-pressed={mobile} onClick={() => setMobile(true)}>Celular</button>{' '}<button className={!mobile ? 'primary' : 'secondary'} aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</button></div></div>
          <div className={`${styles.previewCanvas} ${mobile ? styles.mobile : ''}`} aria-label="Prévia da vitrine">
            <StorefrontShell theme={theme} preview><StorefrontLayout theme={theme} store={data.store} catalogTitle={catalogTitle} preview catalog={<>
              {theme.show_categories && groups.length > 1 && <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>{groups.map(g => <span key={g.id}>{g.name}</span>)}</div>}
              {groups.map(g => <StorefrontProductGroup key={g.id} title={g.name}>{g.items.map(p => <StorefrontProduct key={p.id} product={p} theme={theme} soldOutLabel={data.store.segment === 'servicos' || data.store.segment === 'outros' ? 'indisponível' : 'esgotado'} preview />)}</StorefrontProductGroup>)}
              {!examples.length && <p>Cadastre seus produtos para vê-los aqui.</p>}
            </>} /></StorefrontShell>
          </div>
          <p style={{ marginTop: 12 }}>Mostrando até 8 produtos reais da loja. <a href={storeHref("/products")}>Gerenciar catálogo</a>.</p>
        </div>
      </div>
    </>}
  </main>
}
