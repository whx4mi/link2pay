import test from 'node:test'
import assert from 'node:assert/strict'
import { parseDeliverySettings, resolvePostalZone, quoteDelivery, quoteDistance, formatPostalDeliveryAddress } from '../lib/delivery.ts'
import { normalizeCep } from '../lib/postalCode.ts'

const settings = () => parseDeliverySettings({ enabled: true, lookup_by_cep: true, city: 'São Paulo', state: 'SP', minimum_order: 20, estimate_min: 20, estimate_max: 45, zones: [{ id: 'central', name: 'Região central', fee: 5, neighborhoods: ['Sé', 'Centro'] }, { id: 'norte', name: 'Santana', fee: 8 }] })
const address = { cep: '01001000', street: 'Praça da Sé', neighborhood: 'Sé', city: 'São Paulo', state: 'SP' }

test('CEP aceita somente oito dígitos com hífen opcional', () => {
  assert.equal(normalizeCep('01001-000'), '01001000')
  assert.equal(normalizeCep('01001000'), '01001000')
  for (const value of ['0100', '010010000', '01001A000', '01.001-000', {}, 1001000, null]) assert.equal(normalizeCep(value), null)
})
test('bairro identifica região pelo nome normalizado, sem confiar na área mais barata enviada', () => {
  assert.equal(resolvePostalZone(settings(), { ...address, neighborhood: '  SE ', city: 'SAO PAULO' }, 'norte')?.id, 'central')
  assert.equal(resolvePostalZone(settings(), { ...address, neighborhood: 'Santana' }, 'central')?.fee, 8)
  assert.equal(quoteDelivery(settings(), 'delivery', 'central', 20).fee, 5)
  assert.throws(() => quoteDelivery(settings(), 'delivery', 'central', 19.99), /mínimo/)
  assert.equal(quoteDelivery(settings(), 'pickup', null, 1).fee, 0)
})
test('homônimos de outra cidade, UF e bairros fora da cobertura não ganham frete zero', () => {
  for (const patch of [{ city: 'Campinas' }, { state: 'PR' }, { neighborhood: 'Não atendido' }]) assert.throws(() => resolvePostalZone(settings(), { ...address, ...patch }), /fora|não entrega/)
})
test('CEP geral exige escolha explícita entre áreas existentes e respeita cidade/UF', () => {
  const general = { ...address, neighborhood: '', street: '' }
  assert.equal(resolvePostalZone(settings(), general), null)
  assert.equal(resolvePostalZone(settings(), general, 'norte')?.fee, 8)
  assert.throws(() => resolvePostalZone(settings(), general, 'inventada'), /atendidos/)
  assert.throws(() => resolvePostalZone(settings(), { ...general, city: 'Outra' }, 'norte'), /fora/)
})
test('configuração recusa bairro repetido, local incompleto e conserva áreas legadas', () => {
  assert.throws(() => parseDeliverySettings({ ...settings(), city: '' }), /cidade/)
  assert.throws(() => parseDeliverySettings({ ...settings(), state: 'XX' }), /UF/)
  assert.throws(() => parseDeliverySettings({ ...settings(), zones: [{ id: 'a', name: 'A', fee: 1, neighborhoods: ['Sé'] }, { id: 'b', name: 'B', fee: 2, neighborhoods: ['se'] }] }), /bairro/)
  assert.throws(() => parseDeliverySettings({ ...settings(), zones: [{ id: 'a', name: 'A', fee: 1, neighborhoods: [3] }] }), /bairros/)
  assert.equal(parseDeliverySettings({ ...settings(), zones: [{ id: 'a', name: 'Sé', fee: 1, neighborhoods: [''] }] }).zones[0].neighborhoods, undefined)
  const legacy = parseDeliverySettings({ enabled: true, minimum_order: 0, estimate_min: 20, estimate_max: 40, zones: [{ id: 'a', name: 'Centro', fee: 4 }] })
  assert.equal(legacy.lookup_by_cep, undefined)
  assert.equal(quoteDelivery(legacy, 'delivery', 'a', 5).fee, 4)
})
test('endereço salvo usa logradouro e bairro consultados; número é obrigatório e CEP geral aceita rua', () => {
  const input = { cep: '01001000', number: '10', complement: 'Sala 2', street: 'Rua forjada' }
  assert.match(formatPostalDeliveryAddress(address, input, 'Central'), /^Praça da Sé, 10, Sala 2 — Sé — São Paulo\/SP — CEP 01001-000$/)
  assert.throws(() => formatPostalDeliveryAddress(address, { ...input, number: '' }, 'Central'), /número/)
  assert.match(formatPostalDeliveryAddress({ ...address, street: '', neighborhood: '' }, input, 'Central'), /^Rua forjada, 10, Sala 2 — Central/)
})

test('frete proporcional por km arredonda em centavos, respeita mínimo/limite e não usa km inteiros', () => {
  const distance={enabled:true,price_per_km:2.5,minimum_fee:5,max_km:15}
  assert.equal(quoteDistance(distance,3500).fee,8.75)
  assert.equal(quoteDistance(distance,3000.1).fee,7.51)
  assert.equal(quoteDistance(distance,800).fee,5)
  assert.equal(quoteDistance(distance,15000).fee,37.5)
  for(const value of [15000.1,-1,NaN,Infinity])assert.throws(()=>quoteDistance(distance,value))
  assert.throws(()=>parseDeliverySettings({...settings(),zones:[],distance}),/cadastre/)
})
