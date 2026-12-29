import test from 'node:test'
import assert from 'node:assert/strict'
import {products} from '../src/data/products-index.js'
import {acordesByProduct} from '../src/data/acordes-index.js'
import {notesLookup} from '../src/data/notes-lookup.js'
import {productWear} from '../src/data/wear-index.js'
import {recommendGuide} from '../src/lib/fragrance-guide.js'

test('real catalog: evening, fresh, up to $60',()=>{
 const result=recommendGuide(products,{occasion:'night',budget:60,styles:['fresh'],gender:'all'},{accords:acordesByProduct,notes:notesLookup})
 assert.ok(result.length>=3)
 assert.ok(result.every(r=>!r.product.agotado&&r.product.precioUSD<=60&&productWear(r.product).night===true))
 assert.ok(new Set(result.slice(0,3).map(r=>r.product.house)).size>=2)
 assert.ok(result.every(r=>r.reasons.some(t=>t.includes('nocturno'))))
})
test('direct Sanity flag overrides legacy catalog wear',()=>{
 assert.equal(productWear({id:360,cuandoNoche:false}).night,false)
 assert.equal(productWear({id:360}).night,true)
 assert.equal(productWear({id:99999}).night,undefined)
})
