import { isStoreSegment } from '@/lib/segments'

export class ManagedOnboardingError extends Error {}
export function parseManagedCustomer(input: unknown) {
  if (!input || typeof input !== 'object') throw new ManagedOnboardingError('Cadastro inválido.')
  const v = input as Record<string, unknown>
  const name = typeof v.name === 'string' ? v.name.trim() : ''
  const email = typeof v.email === 'string' ? v.email.trim().toLowerCase() : ''
  const slug = typeof v.slug === 'string' ? v.slug.trim().toLowerCase() : ''
  const whatsapp = typeof v.whatsapp === 'string' ? v.whatsapp.trim() : ''
  if (name.length < 2 || name.length > 120) throw new ManagedOnboardingError('Informe um nome de loja entre 2 e 120 caracteres.')
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ManagedOnboardingError('Informe um e-mail válido do lojista.')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 40) throw new ManagedOnboardingError('O link deve ter de 3 a 40 letras minúsculas, números ou hífens, sem hífen nas pontas.')
  if (!isStoreSegment(v.segment)) throw new ManagedOnboardingError('Escolha um segmento válido.')
  if (whatsapp.length > 60) throw new ManagedOnboardingError('Contato muito longo.')
  return { name, email, slug, whatsapp, segment: v.segment, ...parseServiceProfile(v) }
}

export function parseServiceProfile(value: unknown) {
  if (!value || typeof value !== 'object') throw new ManagedOnboardingError('Serviço inválido.')
  const v = value as Record<string, unknown>
  if (!['setup', 'setup_support'].includes(String(v.package))) throw new ManagedOnboardingError('Escolha implantação ou implantação com suporte.')
  for (const key of ['setup_fee', 'support_monthly_fee']) {
    const n = v[key]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 100000 || Math.abs(n * 100 - Math.round(n * 100)) > 0.000001) throw new ManagedOnboardingError('Informe valores de serviço entre zero e R$ 100.000,00, com até duas casas decimais.')
  }
  if (typeof v.notes !== 'string' || v.notes.length > 2000) throw new ManagedOnboardingError('Use até 2.000 caracteres nas observações do serviço.')
  return { package: v.package as 'setup' | 'setup_support', setup_fee: v.setup_fee as number, support_monthly_fee: v.package === 'setup_support' ? v.support_monthly_fee as number : 0, notes: v.notes.trim() }
}
