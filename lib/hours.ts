// Horário de funcionamento por dia, com faixas. Fuso: America/Sao_Paulo.

export interface Faixa { open: string; close: string } // "HH:MM"
export type BusinessHours = Record<string, Faixa[]>     // chave: seg..dom

export const DIAS: { key: string; label: string }[] = [
  { key: 'seg', label: 'Segunda' }, { key: 'ter', label: 'Terça' }, { key: 'qua', label: 'Quarta' },
  { key: 'qui', label: 'Quinta' }, { key: 'sex', label: 'Sexta' }, { key: 'sab', label: 'Sábado' },
  { key: 'dom', label: 'Domingo' },
]
// getDay(): 0=dom..6=sab → chave
const IDX_TO_KEY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']

function toMin(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '')
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

// Hora local (São Paulo) atual: { key do dia, minutos desde 0h }.
function nowInSP(now = new Date()): { dayIdx: number; min: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  })
  const parts = fmt.formatToParts(now)
  const wd = parts.find(p => p.type === 'weekday')?.value || 'Sun'
  const h = Number(parts.find(p => p.type === 'hour')?.value || '0') % 24
  const m = Number(parts.find(p => p.type === 'minute')?.value || '0')
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  return { dayIdx: map[wd] ?? 0, min: h * 60 + m }
}

// A loja tem algum horário configurado? (senão, tratamos como sempre aberta)
export function hasHours(bh?: BusinessHours | null): boolean {
  if (!bh) return false
  return DIAS.some(d => Array.isArray(bh[d.key]) && bh[d.key].length > 0)
}

// Está aberta agora? Considera faixas que cruzam a meia-noite (close < open).
export function isOpenNow(bh?: BusinessHours | null, now = new Date()): boolean {
  if (!hasHours(bh)) return true // sem config = sempre aberta
  const { dayIdx, min } = nowInSP(now)
  const todayKey = IDX_TO_KEY[dayIdx]
  const prevKey = IDX_TO_KEY[(dayIdx + 6) % 7]

  for (const f of bh![todayKey] || []) {
    const o = toMin(f.open), c = toMin(f.close)
    if (o == null || c == null) continue
    if (c > o && min >= o && min < c) return true          // faixa normal
    if (c <= o && min >= o) return true                    // cruza meia-noite (parte da noite)
  }
  // Faixa do dia anterior que entrou pela madrugada de hoje.
  for (const f of bh![prevKey] || []) {
    const o = toMin(f.open), c = toMin(f.close)
    if (o == null || c == null) continue
    if (c <= o && min < c) return true
  }
  return false
}

// Próxima abertura, como texto curto ("hoje às 18:00", "seg às 09:00").
export function nextOpenLabel(bh?: BusinessHours | null, now = new Date()): string | null {
  if (!hasHours(bh)) return null
  const { dayIdx, min } = nowInSP(now)
  for (let ahead = 0; ahead < 8; ahead++) {
    const idx = (dayIdx + ahead) % 7
    const key = IDX_TO_KEY[idx]
    const faixas = (bh![key] || []).map(f => toMin(f.open)).filter((x): x is number => x != null).sort((a, b) => a - b)
    for (const o of faixas) {
      if (ahead === 0 && o <= min) continue
      const hh = String(Math.floor(o / 60)).padStart(2, '0') + ':' + String(o % 60).padStart(2, '0')
      const quando = ahead === 0 ? 'hoje' : ahead === 1 ? 'amanhã' : DIAS[(idx + 6) % 7].label.toLowerCase()
      return `${quando} às ${hh}`
    }
  }
  return null
}
