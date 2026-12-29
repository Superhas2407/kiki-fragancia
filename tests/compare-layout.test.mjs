import test from 'node:test'
import assert from 'node:assert/strict'
import {comparisonView,comparePairKey} from '../src/lib/product-compare.js'
const a={id:1,name:'First'},b={id:2,name:'Second'},c={id:3,name:'Third'}
test('desktop always includes the three selected perfumes',()=>{const v=comparisonView([a,b,c],false,'1:3');assert.deepEqual(v.visible,[a,b,c]);assert.equal(v.differences.length,3);assert.equal(v.hidden,null)})
test('mobile displays one active pair and identifies the remaining product',()=>{const v=comparisonView([a,b,c],true,comparePairKey(a,c));assert.deepEqual(v.visible,[a,c]);assert.equal(v.hidden,b);assert.equal(v.differences.length,1)})
test('invalid selection or removal falls back without hiding either remaining product',()=>{const v=comparisonView([a,b,c],true,'invalid');assert.deepEqual(v.visible,[a,b]);assert.equal(v.hidden,c);assert.deepEqual(comparisonView([b,c],true,'1:3').visible,[b,c]);assert.equal(comparisonView([],true,'').activePair,undefined)})
