import { normalizeCep, PostalCodeError, type PostalAddress } from './postalCode.ts'
import { BRAZIL_STATES } from './delivery.ts'

// Endpoint fixo, somente CEP. Nome, contato, número e complemento não são enviados.
export async function lookupPostalCode(value: unknown): Promise<PostalAddress> {
  const cep = normalizeCep(value)
  if (!cep) throw new PostalCodeError('Informe um CEP válido com oito dígitos.', 400, 'CEP_INVALID')
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Postal provider unavailable')
    const data = await response.json()
    if (data?.erro === true || data?.erro === 'true') throw new PostalCodeError('CEP não encontrado. Confira os números e tente novamente.', 404, 'CEP_NOT_FOUND')
    if (normalizeCep(data?.cep) !== cep || typeof data.localidade !== 'string' || !data.localidade.trim() || data.localidade.length > 80 || !BRAZIL_STATES.includes(data.uf) || typeof data.bairro !== 'string' || data.bairro.length > 80 || typeof data.logradouro !== 'string' || data.logradouro.length > 120) throw new Error('Invalid postal response')
    return { cep, street: data.logradouro.trim(), neighborhood: data.bairro.trim(), city: data.localidade.trim(), state: data.uf }
  } catch (error) {
    if (error instanceof PostalCodeError) throw error
    throw new PostalCodeError('A consulta de CEP está indisponível. Tente novamente em instantes ou escolha retirada.', 503, 'CEP_UNAVAILABLE')
  }
}
