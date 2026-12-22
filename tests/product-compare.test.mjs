import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanCompareIds,toggleCompare,compareUrl,selectedProducts,compareSearch,preferenceMatches,collectionOverlap,pairwiseAccords} from '../src/lib/product-compare.js'
const a={id:1,house:'Dior',name:'Sauvage',familia:'Amaderada',acordes:['fresco','amaderado'],notasSalida:['Bergamota']}
const b={id:2,house:'YSL',name:'Y',familia:'Aromática',acordes:['Fresco','cítrico']}
const c={id:3,house:'Otra',name:'C'}
const p=[a,b,c]
test('selection limits and validates ids',()=>{assert.deepEqual(cleanCompareIds([1,1,'bad!',2,3,4]),['1','2','3']);assert.deepEqual(toggleCompare(['1','2','3'],4),['1','2','3']);assert.deepEqual(toggleCompare(['1','2'],1),['2']);assert.equal(compareUrl([1,2]),'/comparar?comparar=1&comparar=2');assert.deepEqual(selectedProducts([2,99,1],p),[b,a])})
test('search handles accents and exclusions',()=>{assert.deepEqual(compareSearch(p,'diór sauvage',[]),[a]);assert.deepEqual(compareSearch(p,'Dior',[1]),[]);assert.deepEqual(compareSearch(p,'',[]),[])})
test('personal matches use known characteristics only',()=>{const prefs={familia:['amaderada'],acorde:['fresco','citrico'],nota:['bergamota'],volumen:['100']};const result=preferenceMatches(a,prefs);assert.equal(result.preferred,4);assert.equal(result.covered,4);assert.equal(result.matches.length,3);assert.equal(preferenceMatches(c,prefs).covered,0)})
test('collection shows ownership and actual common accords',()=>{assert.equal(collectionOverlap(a,[a],p).owned,true);const overlap=collectionOverlap(b,[a],p);assert.equal(overlap.owned,false);assert.equal(overlap.closest.name,'Sauvage');assert.deepEqual(overlap.closest.shared.map(t=>t.value),['fresco']);assert.equal(collectionOverlap(b,[{name:'Other',house:'External'}],p).closest,null)})
test('pairwise differences and missing data',()=>{const pairs=pairwiseAccords(p);assert.equal(pairs.length,3);assert.deepEqual(pairs[0].shared.map(t=>t.value),['fresco']);assert.deepEqual(pairs[0].onlyA.map(t=>t.value),['amaderado']);assert.equal(pairs[1].known,false)})
