import test from 'node:test'
import assert from 'node:assert/strict'
import {rankPersonalPromotions} from '../src/lib/personal-promotions.js'
import {verifiedAvailableIds,stockIds} from '../src/lib/catalog-stock.js'
import {sanitizePromotions} from '../src/data/store-promotions.js'
const products=[{id:1,name:'Citrus',house:'A',familia:'Cítrico',precioUSD:40},{id:2,name:'Vanilla',house:'B',familia:'Gourmand',precioUSD:35},{id:3,name:'Wood',house:'C',familia:'Amaderado',precioUSD:50},{id:4,name:'Fresh',house:'D',familia:'Cítrico',precioUSD:45}]
const raw=[{id:'combo',name:'Combo',active:true,count:2,priceUSD:60,productIds:[1,2]},{id:'special',name:'Special',active:true,count:1,priceUSD:35,productIds:[3,4]}]
const promo=sanitizePromotions(raw)
const rank=(available,profile={},fav=[],watch=[],p=promo)=>rankPersonalPromotions(products,p,available,profile,[],fav,watch)
test('no taste evidence means no personalized campaign',()=>assert.deepEqual(rank([1,2,3,4]),[]))
test('favorite and watched exact SKU above generic affinity',()=>{const r=rank([1,2,3,4],{familia:['citrico']},[3],[2]);assert.equal(r[0].promotion.id,'special');assert.equal(r[0].matches[0].product.id,3);assert.equal(r[1].matches[0].product.id,2)})
test('unknown/out of stock excluded even if favorite',()=>assert.deepEqual(rank([2],{},[1]),[]))
test('multiple matched items grouped into one campaign',()=>{const r=rank([1,2],{},[1,2]);assert.equal(r.length,1);assert.equal(r[0].matches.length,2)})
test('disabled or expired campaign never recommended',()=>{const p=sanitizePromotions([{...raw[0],active:false},{...raw[1],endsAt:'2020-01-01'}]);assert.deepEqual(rank([1,3],{},[1,3],[],p),[])})
test('single price must actually reduce product reference',()=>{const p=sanitizePromotions([{...raw[1],priceUSD:50}]);assert.deepEqual(rank([3,4],{},[3,4],[],p),[])})
test('explicit published stock only; duplicates and unknown ignored',()=>assert.deepEqual(verifiedAvailableIds([1,2,3,4,5],[{id:1,agotado:false},{id:2,agotado:true},{id:3,agotado:null},{id:4,agotado:false},{id:4,agotado:false}]),[1]))
test('IDs validated and deduplicated',()=>assert.deepEqual(stockIds([1,1,'2',-1,3]),[1,3]))
