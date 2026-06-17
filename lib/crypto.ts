import crypto from 'crypto'

// AES-256-GCM para guardar o Access Token do Mercado Pago de cada loja.
function getKey(): Buffer {
  const k = process.env.ENCRYPTION_KEY
  if (!k) throw new Error('ENCRYPTION_KEY é obrigatória')
  const buf = Buffer.from(k, 'base64')
  if (buf.length !== 32) {
    throw new Error('ENCRYPTION_KEY deve ter 32 bytes (base64)')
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

export function decrypt(payload: string): string {
  const [ivB, tagB, dataB] = payload.split(':')
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getKey(),
    Buffer.from(ivB, 'base64')
  )
  decipher.setAuthTag(Buffer.from(tagB, 'base64'))
  return Buffer.concat([
    decipher.update(Buffer.from(dataB, 'base64')),
    decipher.final()
  ]).toString('utf8')
}
