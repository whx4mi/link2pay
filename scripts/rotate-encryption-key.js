/* eslint-disable no-console */
const crypto = require('crypto')
const { createClient } = require('@supabase/supabase-js')

function key(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} não configurada`)
  const parsed = Buffer.from(value, 'base64')
  if (parsed.length !== 32) throw new Error(`${name} deve ter 32 bytes em base64`)
  return parsed
}

function decrypt(payload, encryptionKey) {
  const [iv, tag, data] = payload.split(':')
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8')
}

function encrypt(plain, encryptionKey) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join(':')
}

async function main() {
  const current = key('ENCRYPTION_KEY')
  const previous = key('ENCRYPTION_KEY_PREVIOUS')
  if (current.equals(previous)) throw new Error('A chave nova deve ser diferente da anterior')

  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórias')

  const dryRun = process.argv.includes('--dry-run')
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  let scanned = 0
  let rotated = 0
  const pageSize = 500

  for (let offset = 0; ; offset += pageSize) {
    const { data: stores, error } = await db
      .from('stores')
      .select('id, mp_access_token_enc')
      .not('mp_access_token_enc', 'is', null)
      .order('id')
      .range(offset, offset + pageSize - 1)
    if (error) throw error
    if (!stores?.length) break

    for (const store of stores) {
      scanned++
      const payload = store.mp_access_token_enc
      try {
        decrypt(payload, current)
        continue // já usa a chave nova
      } catch { /* tenta a chave anterior */ }

      const plain = decrypt(payload, previous)
      const next = encrypt(plain, current)
      if (!dryRun) {
        const { data: updated, error: updateError } = await db
          .from('stores')
          .update({ mp_access_token_enc: next })
          .eq('id', store.id)
          .eq('mp_access_token_enc', payload)
          .select('id')
          .maybeSingle()
        if (updateError) throw updateError
        if (!updated) {
          console.warn(`Loja ${store.id}: token alterado durante a rotação; ignorado com segurança`)
          continue
        }
      }
      rotated++
    }

    if (stores.length < pageSize) break
  }

  console.log(JSON.stringify({ dryRun, scanned, rotated }))
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
