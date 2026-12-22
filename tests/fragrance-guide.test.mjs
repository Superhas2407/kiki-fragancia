import test from 'node:test'
import assert from 'node:assert/strict'
import {recommendGuide,guideSearch} from '../src/lib/fragrance-guide.js'
const products=[
 {id:1,house:'Dior',name:'One',familia:'Amaderada',acordes:['amaderado','fresco'],precioUSD:70,guidePrice:50,genero:'Masculino',tipo:'Eau de Parfum',cuandoDia:true},
 {id:2,house:'YSL',name:'Two',familia:'Aromática',acordes:['fresco','aromático'],precioUSD:40,genero:'Unisex',tipo:'Eau de Parfum',cuandoNoche:true},
 {id:3,house:'A',name:'Three',familia:'Floral',acordes:['floral'],precioUSD:30,genero:'Femenino',tipo:'Eau de Toilette'},
 {id:4,house:'B',name:'Four',familia:'Amaderada',acordes:['amaderado'],precioUSD:20,agotado:true},
 {id:5,house:'Dior',name:'One',familia:'Amaderada',acordes:['amaderado','fresco'],precioUSD:55,genero:'Masculino',tipo:'Eau de Parfum'},
 {id:6,house:'C',name:'Unknown',precioUSD:10,genero:'Unisex'}
]
const ids=results=>results.map(r=>r.product.id)
test('enforces catalog availability, budget in divisas and deduplication',()=>{const result=recommendGuide(products,{budget:60});assert.ok(ids(result).includes(1));assert.ok(!ids(result).includes(4));assert.ok(!ids(result).includes(5));assert.ok(result.every(r=>Number(r.product.guidePrice??r.product.precioUSD)<=60))})
test('filters styles, gender and concentration without inventing data',()=>{const r=recommendGuide(products,{styles:['wood'],gender:'Masculino',concentration:'Eau de Parfum',occasion:'day'});assert.deepEqual(ids(r),[1]);assert.ok(r[0].reasons.some(v=>v.includes('día')));assert.deepEqual(recommendGuide(products,{styles:['floral'],gender:'Masculino'}),[])})
test('reference matching excludes same fragrance and variant',()=>{const r=recommendGuide(products,{referenceIds:['1']});assert.equal(r[0].product.id,2);assert.ok(r[0].reasons.some(v=>v.includes('fresco')));assert.ok(!ids(r).includes(1));assert.ok(!ids(r).includes(5))})
test('profile opt-in, favorites, and collection ownership',()=>{const context={profile:{acorde:['fresco']},collection:[{...products[0],rating:5}],favorites:[2]};const r=recommendGuide(products,{personal:true},context);assert.equal(r[0].product.id,2);assert.ok(!ids(r).includes(1));assert.ok(!ids(r).includes(5));assert.ok(r[0].reasons.some(v=>v.includes('perfil')));assert.ok(ids(recommendGuide(products,{personal:false},context)).includes(1))})
test('safe search and missing notes',()=>{assert.deepEqual(guideSearch(products,'diór one',[1]).map(p=>p.id),[5]);assert.deepEqual(guideSearch(products,'',[]),[]);assert.deepEqual(recommendGuide([products[5]],{styles:['wood']}),[])})

test('night is mandatory, unknown time is not presented as a match',()=>{
 const p=[{id:1001,house:'A',name:'Night',precioUSD:40,cuandoNoche:true,acordes:['cítrico','amaderado'],familia:'Cítrica'},{id:1002,house:'B',name:'Day only',precioUSD:15,cuandoNoche:false,acordes:['cítrico'],familia:'Cítrica'},{id:1003,house:'C',name:'Unknown',precioUSD:20,acordes:['cítrico'],familia:'Cítrica'}]
 assert.deepEqual(ids(recommendGuide(p,{occasion:'night',budget:60,styles:['fresh']})),[1001])
})
test('diversity does not prioritize all cheapest products of one house',()=>{
 const p=[{id:1101,house:'A',name:'Fresh cheap',precioUSD:15,cuandoNoche:true,acordes:['fresco','amaderado'],familia:'Cítrica'},{id:1102,house:'A',name:'Fresh cheap 2',precioUSD:15,cuandoNoche:true,acordes:['fresco','amaderado'],familia:'Cítrica'},{id:1103,house:'B',name:'Evening citrus',precioUSD:60,cuandoNoche:true,acordes:['cítrico','fresco','amaderado','cálido especiado'],familia:'Cítrica'},{id:1104,house:'C',name:'Citrus',precioUSD:40,cuandoNoche:true,acordes:['cítrico','amaderado'],familia:'Cítrica'}]
 const r=recommendGuide(p,{occasion:'night',budget:60,styles:['fresh']})
 assert.equal(r[0].product.id,1103)
 assert.equal(new Set(r.slice(0,3).map(x=>x.product.house)).size,3)
})
test('conflicting family and accords are not called fresh',()=>{
 const p=[{id:1201,house:'A',name:'Conflict',precioUSD:30,cuandoNoche:true,acordes:['oud','cuero'],familia:'Cítrica',notasSalida:['Bergamota']}]
 assert.deepEqual(recommendGuide(p,{occasion:'night',budget:60,styles:['fresh']}),[])
})
