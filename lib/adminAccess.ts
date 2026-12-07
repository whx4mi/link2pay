export class AdminAccessError extends Error {}
export function parseAccessCommand(value: unknown) {
  if (!value || typeof value !== 'object') throw new AdminAccessError('Requisição inválida.')
  const v = value as Record<string, unknown>
  if (typeof v.storeId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.storeId)) throw new AdminAccessError('Loja inválida.')
  if (!['grant', 'revoke', 'suspend', 'unsuspend', 'set_until'].includes(String(v.action))) throw new AdminAccessError('Escolha uma ação válida.')
  if (v.action === 'grant' && (typeof v.days !== 'number' || !Number.isSafeInteger(v.days) || v.days < 1 || v.days > 3650)) throw new AdminAccessError('Informe entre 1 e 3.650 dias adicionais.')
  let until: string | undefined
  if (v.action === 'set_until') {
    if (typeof v.until !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.until)) throw new AdminAccessError('Escolha uma data válida.')
    const date = new Date(`${v.until}T00:00:00Z`)
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== v.until) throw new AdminAccessError('Escolha uma data válida.')
    until = new Date(`${v.until}T23:59:59.999-03:00`).toISOString()
  }
  return { storeId: v.storeId, action: v.action as 'grant' | 'revoke' | 'suspend' | 'unsuspend' | 'set_until', days: v.days as number | undefined, until }
}

export function accessPatch(command: ReturnType<typeof parseAccessCommand>, current: { pro_until: string | null }, now = new Date()) {
  if (command.action === 'revoke') return { plan: 'free', pro_until: null }
  if (command.action === 'suspend') return { suspended: true }
  if (command.action === 'unsuspend') return { suspended: false }
  if (command.action === 'set_until') return { plan: 'pro', pro_until: command.until }
  const base = current.pro_until && new Date(current.pro_until) > now ? new Date(current.pro_until) : now
  return { plan: 'pro', pro_until: new Date(base.getTime() + command.days! * 86400000).toISOString() }
}
