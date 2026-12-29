'use client'
import type { CSSProperties, ReactNode } from 'react'
import { buttonTextColor, contrastRatio, type StorefrontTheme } from '@/lib/storefrontTheme'
import styles from './Storefront.module.css'
import { presentationLabel, type PresentationData } from '@/lib/inventory'

export interface StorefrontProductData extends PresentationData {
  available_quantity?: number
  id: string; name: string; price: number; description?: string | null; image_url?: string | null; sold_out?: boolean; category_id?: string | null
}
export interface StorefrontBrand {
  name: string; logo_url?: string | null; cover_url?: string | null; whatsapp?: string | null; is_open?: boolean; next_open?: string | null
}

export function StorefrontShell({ theme, children, preview = false }: { theme: StorefrontTheme; children: ReactNode; preview?: boolean }) {
  const colors = theme.colors
  const variables = {
    '--bg': colors.background, '--surface': colors.surface, '--text': colors.text,
    '--accent': contrastRatio(colors.accent, colors.background) >= 4.5 && contrastRatio(colors.accent, colors.surface) >= 4.5 ? colors.accent : colors.text,
    '--sf-brand': colors.accent, '--sf-ink': buttonTextColor(colors.accent), '--radius': `${theme.radius}px`,
    '--font': theme.font === 'serif' ? 'Georgia, "Times New Roman", serif' : theme.font === 'mono' ? 'Consolas, monospace' : 'system-ui, -apple-system, "Segoe UI", sans-serif',
  } as CSSProperties
  return <div className={`${styles.scope} ${preview ? styles.preview : ''}`} style={variables} data-template={theme.template} data-layout={theme.layout} data-ratio={theme.image_ratio}>{children}</div>
}

export function StorefrontLayout({ theme, store, catalog, catalogTitle = 'Catálogo', preview = false }: { theme: StorefrontTheme; store: StorefrontBrand; catalog: ReactNode; catalogTitle?: string; preview?: boolean }) {
  const phone = (store.whatsapp || '').replace(/\D/g, '')
  const whatsapp = phone ? `https://wa.me/${phone.startsWith('55') ? phone : '55' + phone}` : null
  return <div className={styles.container}>
    {theme.show_cover && store.cover_url && <img className={styles.cover} src={store.cover_url} alt={`Capa de ${store.name}`} />}
    <header className={styles.header}>
      {store.logo_url && <img className={styles.logo} src={store.logo_url} alt={store.name} />}
      <div className={styles.brand}><h1>{store.name}</h1><p>{catalogTitle}</p>
        {theme.show_hours && <span className={styles.availability}>{store.is_open !== false ? '🟢 Aberto agora' : `🔴 Fechado${store.next_open ? ` · abre ${store.next_open}` : ''}`}{preview ? ' · prévia' : ''}</span>}
      </div>
    </header>
    {theme.sections.map(section => {
      if (section === 'intro') return theme.title || theme.subtitle ? <section key={section} className={styles.intro}>{theme.title && <h2>{theme.title}</h2>}{theme.subtitle && <p>{theme.subtitle}</p>}</section> : null
      if (section === 'catalog') return <section key={section} className={styles.section} aria-label={catalogTitle}>{catalog}</section>
      if (section === 'about') return theme.about ? <section key={section} className={`${styles.section} ${styles.about}`}><h2>Sobre a loja</h2><p>{theme.about}</p></section> : null
      return whatsapp ? <section key={section} className={`${styles.section} ${styles.contact}`}><h2>Fale com a loja</h2>{preview ? <span>Contato da loja pelo WhatsApp</span> : <a href={whatsapp} target="_blank" rel="noreferrer">Conversar no WhatsApp</a>}</section> : null
    })}
    <footer className={styles.footer}>{store.name}</footer>
  </div>
}

export function StorefrontProduct({ product: p, theme, qty = 0, selfservice = false, soldOutLabel = 'esgotado', onSetQty, preview = false }: {
  product: StorefrontProductData; theme: StorefrontTheme; qty?: number; selfservice?: boolean; soldOutLabel?: string; onSetQty?: (id: string, qty: number) => void; preview?: boolean
}) {
  const showPhoto = theme.show_images && (p.image_url || theme.layout !== 'list')
  return <article className={styles.product} data-sold-out={!!p.sold_out}>
    {showPhoto && (p.image_url ? <img className={styles.photo} src={p.image_url} alt={p.name} loading="lazy" /> : <div className={styles.photo} aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</div>)}
    <div className={styles.productInfo}>
      <div className={styles.productTitle}><h3>{p.name}</h3><span className={styles.price}>{Number(p.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
      {p.sold_out && <span className={styles.soldOut}>{soldOutLabel}</span>}
      {presentationLabel(p) && <p className={styles.description}>{presentationLabel(p)}</p>}
      {theme.show_descriptions && p.description && <p className={styles.description}>{p.description}</p>}
      {(selfservice || preview) && !p.sold_out && <div className={styles.actions}>
        {qty === 0 ? <button type="button" className="primary" aria-label={`Adicionar ${p.name}`} disabled={preview} onClick={() => onSetQty?.(p.id, 1)}>+ Adicionar</button> : <>
          <button type="button" className="secondary" aria-label={`Diminuir ${p.name}`} onClick={() => onSetQty?.(p.id, qty - 1)}>−</button>
          <span aria-label={`Quantidade de ${p.name}`}>{qty}</span>
          <button type="button" className="secondary" aria-label={`Aumentar ${p.name}`} disabled={qty >= Math.min(999, p.available_quantity ?? 999)} onClick={() => onSetQty?.(p.id, Math.min(999, p.available_quantity ?? 999, qty + 1))}>+</button>
        </>}
      </div>}
    </div>
  </article>
}

export function StorefrontProductGroup({ title, children }: { title?: string; children: ReactNode }) {
  return <div>{title && <h2 className={styles.groupTitle}>{title}</h2>}<div className={styles.products}>{children}</div></div>
}
