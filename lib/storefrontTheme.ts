export type StorefrontTemplate = 'legacy' | 'express' | 'menu' | 'atelier' | 'studio' | 'essential'
export type StorefrontSection = 'intro' | 'catalog' | 'about' | 'contact'
export interface StorefrontTheme {
  version: 1
  template: StorefrontTemplate
  layout: 'list' | 'grid' | 'compact'
  font: 'sans' | 'serif' | 'mono'
  colors: { background: string; surface: string; text: string; accent: string }
  radius: number
  image_ratio: 'square' | 'portrait' | 'landscape'
  show_images: boolean
  show_descriptions: boolean
  show_categories: boolean
  show_hours: boolean
  show_cover: boolean
  title: string
  subtitle: string
  about: string
  sections: StorefrontSection[]
}

export const STOREFRONT_TEMPLATES = [
  { id: 'express', name: 'Express', segments: ['conveniencia'], description: 'Grade compacta, categorias rápidas e foco em comprar.', layout: 'compact', font: 'sans', accent: '#087f5b', title: 'Tudo para o seu dia' },
  { id: 'menu', name: 'Menu', segments: ['food'], description: 'Cardápio em lista, com descrição e foto lateral.', layout: 'list', font: 'sans', accent: '#a94025', title: 'Escolha seu próximo sabor' },
  { id: 'atelier', name: 'Atelier', segments: ['moda'], description: 'Fotos maiores, grade editorial e espaço para detalhes.', layout: 'grid', font: 'serif', accent: '#78503d', title: 'Descubra sua próxima escolha' },
  { id: 'studio', name: 'Studio', segments: ['servicos'], description: 'Apresentação do negócio e lista de serviços com detalhes.', layout: 'list', font: 'sans', accent: '#703d98', title: 'Cuidado com cada detalhe' },
  { id: 'essential', name: 'Essencial', segments: ['outros'], description: 'Lista simples, leitura clara e poucos elementos.', layout: 'list', font: 'sans', accent: '#225f90', title: 'Explore nosso catálogo' },
  { id: 'legacy', name: 'Original', segments: [], description: 'Visual escuro original da sua vitrine.', layout: 'list', font: 'mono', accent: '#00e096', title: '' },
] as const

const HEX = /^#[0-9a-f]{6}$/i
const SECTIONS: StorefrontSection[] = ['intro', 'catalog', 'about', 'contact']

export function contrastRatio(first: string, second: string): number {
  const luminance = (hex: string) => {
    const values = hex.slice(1).match(/../g)!.map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722
  }
  const a = luminance(first), b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function buttonTextColor(accent: string): string {
  return contrastRatio(accent, '#ffffff') >= contrastRatio(accent, '#000000') ? '#ffffff' : '#000000'
}

export function defaultStorefrontTheme(template: StorefrontTemplate = 'legacy', accent?: string | null): StorefrontTheme {
  const preset = STOREFRONT_TEMPLATES.find(t => t.id === template) || STOREFRONT_TEMPLATES[5]
  const dark = preset.id === 'legacy'
  return {
    version: 1, template: preset.id, layout: preset.layout, font: preset.font,
    colors: { background: dark ? '#0a0a0a' : '#f5f5f2', surface: dark ? '#141414' : '#ffffff', text: dark ? '#e8e8e8' : '#242b2c', accent: accent && HEX.test(accent) ? accent : preset.accent },
    radius: preset.id === 'atelier' ? 2 : 14,
    image_ratio: preset.id === 'atelier' ? 'portrait' : 'square',
    show_images: true, show_descriptions: true, show_categories: true, show_hours: true, show_cover: true,
    title: preset.title, subtitle: '', about: '',
    sections: preset.id === 'studio' ? ['intro', 'about', 'catalog', 'contact'] : [...SECTIONS],
  }
}

export class StorefrontThemeError extends Error {}

export function parseStorefrontTheme(value: unknown): StorefrontTheme {
  if (!value || typeof value !== 'object' || Array.isArray(value) || JSON.stringify(value).length > 12000) throw new StorefrontThemeError('Configuração da vitrine inválida.')
  const v = value as Record<string, unknown>
  if (v.version !== 1 || !STOREFRONT_TEMPLATES.some(t => t.id === v.template)) throw new StorefrontThemeError('Escolha um modelo de vitrine válido.')
  if (typeof v.layout !== 'string' || !['list', 'grid', 'compact'].includes(v.layout) || typeof v.font !== 'string' || !['sans', 'serif', 'mono'].includes(v.font) || typeof v.image_ratio !== 'string' || !['square', 'portrait', 'landscape'].includes(v.image_ratio)) throw new StorefrontThemeError('Revise layout, fonte e formato das imagens.')
  if (!Number.isInteger(v.radius) || Number(v.radius) < 0 || Number(v.radius) > 24) throw new StorefrontThemeError('Arredondamento deve ficar entre 0 e 24.')
  const c = v.colors as Record<string, unknown> | undefined
  if (!c || ['background', 'surface', 'text', 'accent'].some(key => typeof c[key] !== 'string' || !HEX.test(c[key] as string))) throw new StorefrontThemeError('Use cores no formato hexadecimal, como #225f90.')
  const colors = { background: c.background as string, surface: c.surface as string, text: c.text as string, accent: c.accent as string }
  if (contrastRatio(colors.text, colors.background) < 4.5 || contrastRatio(colors.text, colors.surface) < 4.5) throw new StorefrontThemeError('Aumente o contraste entre o texto e os fundos para manter a leitura.')
  for (const key of ['show_images', 'show_descriptions', 'show_categories', 'show_hours', 'show_cover']) if (typeof v[key] !== 'boolean') throw new StorefrontThemeError('Opção de exibição inválida.')
  for (const [key, max] of [['title', 80], ['subtitle', 280], ['about', 1200]] as const) if (typeof v[key] !== 'string' || v[key].length > max) throw new StorefrontThemeError(`Revise o texto de ${key} (máximo ${max} caracteres).`)
  if (!Array.isArray(v.sections) || v.sections.length > 4 || !v.sections.includes('catalog') || new Set(v.sections).size !== v.sections.length || v.sections.some(s => !SECTIONS.includes(s as StorefrontSection))) throw new StorefrontThemeError('Mantenha o catálogo e use cada seção apenas uma vez.')
  return {
    version: 1, template: v.template as StorefrontTemplate, layout: v.layout as StorefrontTheme['layout'], font: v.font as StorefrontTheme['font'],
    colors, radius: Number(v.radius), image_ratio: v.image_ratio as StorefrontTheme['image_ratio'],
    show_images: v.show_images as boolean, show_descriptions: v.show_descriptions as boolean, show_categories: v.show_categories as boolean, show_hours: v.show_hours as boolean, show_cover: v.show_cover as boolean,
    title: (v.title as string).trim(), subtitle: (v.subtitle as string).trim(), about: (v.about as string).trim(), sections: [...v.sections] as StorefrontSection[],
  }
}

export function readPublishedTheme(value: unknown, accent?: string | null): StorefrontTheme {
  try { return parseStorefrontTheme(value) } catch { return defaultStorefrontTheme('legacy', accent) }
}

export function isMissingThemeTable(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && ['42P01', 'PGRST205'].includes(error.code || '') && /\bstorefront_settings\b/.test(error.message || '')
}
