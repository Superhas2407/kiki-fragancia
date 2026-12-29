import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanRestock,changeRestock,restockStates} from '../src/lib/restock.js'
test('filters and deduplicates invalid IDs',()=>assert.deepEqual(cleanRestock([1,1,'2',2,null,-3]),[1,2]))
test('adds and removes exact presentations',()=>{assert.deepEqual(changeRestock([1],2,true),[1,2]);assert.deepEqual(changeRestock([1,2],1,false),[2]);assert.deepEqual(changeRestock([1],1,true),[1])})
test('limit is enforced',()=>assert.throws(()=>changeRestock(Array.from({length:30},(_,i)=>i+1),31,true)))
test('availability confirmed only by explicit false',()=>assert.deepEqual(restockStates([1,2,3,4],[{id:1,agotado:false},{id:2,agotado:true},{id:3,agotado:null}]).map(x=>x.state),['available','waiting','unknown','unknown']))
test('duplicate results never confirm stock',()=>assert.equal(restockStates([1],[{id:1,agotado:false},{id:1,agotado:false}])[0].state,'unknown'))
test('failed checks cannot generate alerts',()=>assert.equal(restockStates([1],undefined)[0].state,'unknown'))
