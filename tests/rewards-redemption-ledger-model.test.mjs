// Reference model for staged SQL semantics only. Does not call a database, generate real codes or mutate orders.
import test from 'node:test'
import assert from 'node:assert/strict'
const UNIT=6000,MIN=60_000
const clone=x=>structuredClone(x)
const award=(id,units,expires)=>({id,units,expires,reversed:false})
const active=(r,at)=>r.status==='consumed'||r.status==='reserved'&&r.expiry>at
const available=(state,at)=>state.awards.filter(a=>!a.reversed&&a.expires>at).reduce((sum,a)=>sum+Math.max(0,a.units-state.reservations.filter(r=>active(r,at)).reduce((s,r)=>s+(r.alloc[a.id]??0),0)),0)
const hold=state=>state.reservations.some(r=>r.status==='consumed'&&state.awards.some(a=>a.reversed&&r.alloc[a.id]))
function reserve(state,key,points,at){
 const old=state.reservations.find(r=>r.key===key)
 if(old){if(old.points!==points)throw Error('conflict');return old}
 if(hold(state)||state.reservations.some(r=>r.status==='reserved'&&r.expiry>at))throw Error('unavailable')
 if(available(state,at)<points*UNIT)throw Error('insufficient')
 let need=points*UNIT,expiry=at+30*MIN,alloc={}
 for(const a of [...state.awards].sort((a,b)=>a.expires-b.expires||a.id.localeCompare(b.id))){
  if(a.reversed||a.expires<=at)continue
  const free=a.units-state.reservations.filter(r=>active(r,at)).reduce((sum,r)=>sum+(r.alloc[a.id]??0),0)
  const take=Math.min(need,Math.max(0,free))
  if(take){alloc[a.id]=take;need-=take;expiry=Math.min(expiry,a.expires)}
  if(!need)break
 }
 if(need)throw Error('insufficient')
 const r={key,points,alloc,expiry,status:'reserved'};state.reservations.push(r);return r
}
function consume(state,key,receipt,at){
 const r=state.reservations.find(x=>x.key===key)
 if(r?.status==='consumed'&&r.receipt===receipt)return r
 if(!r||r.status!=='reserved'||r.expiry<=at||hold(state)||state.reservations.some(x=>x.receipt===receipt))throw Error('unavailable')
 r.status='consumed';r.receipt=receipt;return r
}
function reverseAward(state,id){state.awards.find(a=>a.id===id).reversed=true;for(const r of state.reservations)if(r.status==='reserved'&&(r.alloc[id]||hold(state)))r.status='cancelled'}
function refundReceipt(state,receipt){let r=state.reservations.find(x=>x.receipt===receipt&&x.status==='consumed');if(r)r.status='refunded'}
const fixture=()=>({awards:[award('a',35000,100*MIN),award('b',45000,200*MIN)],reservations:[]})
test('FIFO exact units and idempotent reserve, one open at a time',()=>{
 const s=fixture(),r=reserve(s,'req',10,0)
 assert.deepEqual(r.alloc,{a:35000,b:25000});assert.equal(available(s,0),20000)
 assert.equal(reserve(s,'req',10,1),r);assert.throws(()=>reserve(s,'req',25,1));assert.throws(()=>reserve(s,'different',1,1))
})
test('expired reservation releases units and cannot be consumed; expiry is bounded by source award',()=>{
 const s=fixture();s.awards[0].expires=5*MIN
 const r=reserve(s,'req',10,0);assert.equal(r.expiry,5*MIN)
 assert.equal(available(s,5*MIN),45000);assert.throws(()=>consume(s,'req','receipt',5*MIN))
})
test('consumed allocations remain spent and receipt retry is idempotent',()=>{
 const s=fixture();reserve(s,'req',10,0);const used=consume(s,'req','receipt',1)
 assert.equal(consume(s,'req','receipt',2),used);assert.equal(available(s,2),20000)
 reserve(s,'another',1,2);assert.throws(()=>consume(s,'another','receipt',3))
})
test('refund restores only original active awards, source reversal puts consumed reward on review hold',()=>{
 const s=fixture();reserve(s,'req',10,0);consume(s,'req','receipt',1)
 reverseAward(s,'a');assert.equal(hold(s),true);assert.throws(()=>reserve(s,'another',1,2))
 assert.equal(available(s,2),20000)
 refundReceipt(s,'receipt');assert.equal(hold(s),false);assert.equal(available(s,2),45000)
 assert.equal(available(s,201*MIN),0)
})
test('reversing source cancels reservation and releases other units',()=>{
 const s=fixture();reserve(s,'req',10,0);reverseAward(s,'a')
 assert.equal(s.reservations[0].status,'cancelled');assert.equal(available(s,1),45000)
})
