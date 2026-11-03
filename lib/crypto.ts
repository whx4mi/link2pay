import crypto from 'crypto'

function parseKey(value: string | undefined, name: string): Buffer {
  if (!value) throw new Error(`${name} é obrigatória`)
  const buf = Buffer.from(value, 'base64')
  if (buf.length !== 32) throw new Error(`${name} deve ter 32 bytes (base64)`)
  return buf
}

// AES-256-GCM para guardar o Access Token do Mercado Pago de cada loja.
function getKey(): Buffer {
  return parseKey(process.env.ENCRYPTION_KEY, 'ENCRYPTION_KEY')
}

function getPreviousKey(): Buffer | null {
  const k = process.env.ENCRYPTION_KEY_PREVIOUS
  if (!k) return null
  const buf = Buffer.from(k, 'base64')
  if (buf.length !== 32) {
    throw new Error('ENCRYPTION_KEY_PREVIOUS deve ter 32 bytes (base64)')
  }
  return buf
}

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join(':')
}

function decryptWithKey(payload: string, key: Buffer): string {
  const [ivB, tagB, dataB] = payload.split(':')
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB, 'base64')
  )
  decipher.setAuthTag(Buffer.from(tagB, 'base64'))
  return Buffer.concat([
    decipher.update(Buffer.from(dataB, 'base64')),
    decipher.final()
  ]).toString('utf8')
}

export function decrypt(payload: string): string {
  const current = getKey()
  try {
    return decryptWithKey(payload, current)
  } catch (primaryError) {
    const previous = getPreviousKey()
    if (previous) {
      try {
        return decryptWithKey(payload, previous)
      } catch { /* a falha original é mais útil */ }
    }
    throw primaryError
  }
}
