import test from 'node:test'
import assert from 'node:assert/strict'
import { parseInventoryFields, presentationLabel } from '../lib/inventory.ts'
import { resolveCatalogItems, PublicCheckoutValidationError } from '../lib/publicCheckout.ts'
test('apresentação é explícita e formulário recusa quantidades fracionadas ou vínculo inválido',()=>{
  assert.equal(presentationLabel({presentation:'pack',volume:'350 ml',units_per_item:6}),'Pack · 6 unidades · 350 ml')
  assert.throws(()=>parseInventoryFields({units_per_item:1.5}))
  assert.throws(()=>parseInventoryFields({stock_enabled:true}))
  assert.throws(()=>parseInventoryFields({stock_on_hand:-1}))
  assert.throws(()=>parseInventoryFields({presentation:'<script>'}))
})
test('checkout vincula produto real e exige revisar quantidade que perdeu disponibilidade',()=>{
  const id='11111111-1111-4111-8111-111111111111'
  assert.throws(()=>resolveCatalogItems([{id,quantity:2}],[{id,name:'Refri',price:5,available_quantity:1}]),(e:unknown)=>e instanceof PublicCheckoutValidationError && e.status===409)
  assert.equal(resolveCatalogItems([{id,quantity:1}],[{id,name:'Refri',price:5}])[0].product_id,id)
})
