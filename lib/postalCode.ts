export interface PostalAddress { cep: string; street: string; neighborhood: string; city: string; state: string }
export interface PostalDeliveryInput { cep: string; number: string; complement: string; street: string }
export function normalizeCep(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{5}-?\d{3}$/.test(value.trim())) return null
  return value.trim().replace('-', '')
}
export function parsePostalDeliveryInput(value: unknown): PostalDeliveryInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PostalCodeError('Consulte o CEP e informe o endereço de entrega.', 400, 'DELIVERY_ADDRESS_INVALID')
  const v = value as Record<string, unknown>, cep = normalizeCep(v.cep)
  if (!cep) throw new PostalCodeError('Informe um CEP válido com oito dígitos.', 400, 'CEP_INVALID')
  const strings: Record<string, string> = {}
  for (const [key, max] of [['number',20], ['street',120], ['complement',80]] as const) {
    if (v[key] !== undefined && (typeof v[key] !== 'string' || v[key].trim().length > max)) throw new PostalCodeError('Confira o número, a rua e o complemento do endereço.', 400, 'DELIVERY_ADDRESS_INVALID')
    strings[key] = typeof v[key] === 'string' ? v[key].trim() : ''
  }
  return { cep, number: strings.number, street: strings.street, complement: strings.complement }
}
export class PostalCodeError extends Error {
  status: number
  code: string
  constructor(message: string, status: number, code: string) { super(message); this.status = status; this.code = code }
}
