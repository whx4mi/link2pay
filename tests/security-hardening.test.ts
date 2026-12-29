import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

import { hasOperationalAccess, isAdminAuthorized } from '../lib/accessPolicy.ts'
import { decrypt, encrypt } from '../lib/crypto.ts'
import { shouldSettlePayOnDelivery } from '../lib/orderPolicy.ts'
import { encodeCsvCell, escapeHtml, safeHttpUrl, safeSubjectText } from '../lib/outputEncoding.ts'
import {
  parseRequestedCatalogItems,
  PublicCheckoutValidationError,
  resolveCatalogItems,
} from '../lib/publicCheckout.ts'
import { hasValidBearerSecret } from '../lib/serverSecrets.ts'

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111'
const SECOND_ID = '22222222-2222-4222-8222-222222222222'

test('checkout ignora nome/preço do cliente e usa o catálogo', () => {
  const request = parseRequestedCatalogItems([{
    id: PRODUCT_ID,
    quantity: 2,
    name: 'produto adulterado',
    unit_price: 0.01,
  }])
  assert.deepEqual(resolveCatalogItems(request, [{
    id: PRODUCT_ID,
    name: 'Produto real',
    price: 19.9,
    active: true,
    sold_out: false,
  }]), [{ product_id: PRODUCT_ID, name: 'Produto real', quantity: 2, unit_price: 19.9 }])
})

test('checkout rejeita IDs duplicados, ausentes e produtos indisponíveis', () => {
  assert.throws(
    () => parseRequestedCatalogItems([{ id: PRODUCT_ID, quantity: 1 }, { id: PRODUCT_ID, quantity: 1 }]),
    PublicCheckoutValidationError
  )
  const request = parseRequestedCatalogItems([{ id: SECOND_ID, quantity: 1 }])
  assert.throws(() => resolveCatalogItems(request, []), PublicCheckoutValidationError)
  assert.throws(
    () => resolveCatalogItems(request, [{ id: SECOND_ID, name: 'Esgotado', price: 10, sold_out: true }]),
    PublicCheckoutValidationError
  )
})

test('política operacional bloqueia suspensão e expiração', () => {
  const now = new Date('2026-11-02T12:00:00Z')
  assert.equal(hasOperationalAccess({ plan: 'pro', pro_until: '2026-11-03T12:00:00Z' }, now), true)
  assert.equal(hasOperationalAccess({ plan: 'pro', pro_until: '2026-11-01T12:00:00Z' }, now), false)
  assert.equal(hasOperationalAccess({ plan: 'pro', suspended: true }, now), false)
  assert.equal(hasOperationalAccess({ plan: 'free' }, now), false)
})

test('revogação persistida vence o bootstrap de admin', () => {
  const bootstrap = ['owner@example.com']
  assert.equal(isAdminAuthorized(null, 'owner@example.com', bootstrap), true)
  assert.equal(isAdminAuthorized({ active: true }, 'owner@example.com', bootstrap), true)
  assert.equal(isAdminAuthorized({ active: false }, 'owner@example.com', bootstrap), false)
  assert.equal(isAdminAuthorized(undefined, 'owner@example.com', bootstrap), false)
})

test('cliente não liquida COD; lojista mantém o fluxo legítimo', () => {
  assert.equal(shouldSettlePayOnDelivery('cliente', true, true, 'pending'), false)
  assert.equal(shouldSettlePayOnDelivery('lojista', true, true, 'pending'), true)
  assert.equal(shouldSettlePayOnDelivery('lojista', false, true, 'pending'), false)
})

test('CSV neutraliza fórmulas sem converter números reais', () => {
  for (const value of ['=1+1', '+cmd', '-1+2', '@SUM(A1)', '  =1+1', '\t=1+1', '\r=1+1']) {
    const encoded = encodeCsvCell(value)
    const cellText = encoded.startsWith('"') ? encoded.slice(1, -1).replace(/""/g, '"') : encoded
    assert.ok(cellText.startsWith("'"), value)
  }
  assert.equal(encodeCsvCell(-10), '-10')
  assert.equal(encodeCsvCell('a;"b"'), '"a;""b"""')
})

test('HTML, assunto e URLs são codificados no contexto correto', () => {
  assert.equal(escapeHtml('<img src=x onerror="x"> &'), '&lt;img src=x onerror=&quot;x&quot;&gt; &amp;')
  assert.equal(safeSubjectText('nome\r\nBcc: x'), 'nome Bcc: x')
  assert.equal(safeHttpUrl('javascript:alert(1)'), null)
  assert.equal(safeHttpUrl('https://example.com/pay?a=1&b=2'), 'https://example.com/pay?a=1&b=2')
})

test('cron falha fechado sem segredo e exige Bearer exato', () => {
  assert.equal(hasValidBearerSecret(undefined, null), false)
  assert.equal(hasValidBearerSecret('', 'Bearer '), false)
  assert.equal(hasValidBearerSecret('secret', null), false)
  assert.equal(hasValidBearerSecret('secret', 'Bearer wrong'), false)
  assert.equal(hasValidBearerSecret('secret', 'Bearer secret'), true)
})

test('rotação de ENCRYPTION_KEY preserva ciphertexts antigos', () => {
  const oldKey = randomBytes(32).toString('base64')
  const newKey = randomBytes(32).toString('base64')
  const savedCurrent = process.env.ENCRYPTION_KEY
  const savedPrevious = process.env.ENCRYPTION_KEY_PREVIOUS
  try {
    process.env.ENCRYPTION_KEY = oldKey
    delete process.env.ENCRYPTION_KEY_PREVIOUS
    const oldCiphertext = encrypt('APP_USR-token-antigo')

    process.env.ENCRYPTION_KEY = newKey
    process.env.ENCRYPTION_KEY_PREVIOUS = oldKey
    assert.equal(decrypt(oldCiphertext), 'APP_USR-token-antigo')

    const newCiphertext = encrypt('APP_USR-token-novo')
    delete process.env.ENCRYPTION_KEY_PREVIOUS
    assert.equal(decrypt(newCiphertext), 'APP_USR-token-novo')
  } finally {
    if (savedCurrent === undefined) delete process.env.ENCRYPTION_KEY
    else process.env.ENCRYPTION_KEY = savedCurrent
    if (savedPrevious === undefined) delete process.env.ENCRYPTION_KEY_PREVIOUS
    else process.env.ENCRYPTION_KEY_PREVIOUS = savedPrevious
  }
})
