export function escapeHtml(value?: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function safeSubjectText(value?: unknown): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim()
}

export function safeHttpUrl(value?: unknown): string | null {
  try {
    const url = new URL(String(value ?? ''))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

// Fórmulas são interpretadas mesmo dentro de campos CSV corretamente citados.
// O apóstrofo força texto nas planilhas sem alterar valores numéricos reais.
export function encodeCsvCell(value: unknown): string {
  if (value == null) return ''
  const raw = String(value)
  const safe = typeof value === 'string' && /^(?:[\u0000-\u0020]*[=+\-@]|[\t\r])/.test(raw)
    ? `'${raw}`
    : raw
  return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
