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
