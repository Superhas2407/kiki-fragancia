import test from 'node:test'
import assert from 'node:assert/strict'
import {parseStaffMember,staffSaleEstimate,lookupMatches,verifiedFieldChange} from '../src/lib/rewards-desk.js'
const code='KF-0123456789ABCDEF'
const gold={code,optedIn:true,tier:'gold',balance:10,balanceUnits:63000,qualifyingCents:15000,reviewHold:false}
test('staff lookup validates exact membership and tier snapshot',()=>{
 assert.deepEqual(parseStaffMember(gold,code.toLowerCase()),gold)
 for(const bad of [{...gold,code:'KF-AAAAAAAAAAAAAAAA'},{...gold,tier:'classic'},{...gold,balance:11},{...gold,reviewHold:null},{...gold,balanceUnits:-1}])assert.throws(()=>parseStaffMember(bad,code))
})
test('nonmember may log history without fabricated rewards',()=>{
 const m=parseStaffMember({code,optedIn:false,tier:null,balance:null,balanceUnits:null,qualifyingCents:null,reviewHold:false},code)
 assert.deepEqual(m,{code,optedIn:false})
 assert.equal(staffSaleEstimate(m,{code,amount:'100'}),null)
 assert.throws(()=>parseStaffMember({...gold,optedIn:false},code))
})
test('estimate uses prior tier even when sale reaches next tier',()=>{
 const e=staffSaleEstimate(gold,{code,amount:'250'})
 assert.equal(e.units,100000);assert.equal(e.current.tier.id,'gold');assert.equal(e.projected.tier.id,'black')
})
test('invalid amount or mismatched member returns no estimate',()=>{
 for(const input of [{code,amount:'2.555'},{code:'KF-AAAAAAAAAAAAAAAA',amount:'100'}])assert.equal(staffSaleEstimate(gold,input),null)
 assert.equal(lookupMatches(gold,code.toLowerCase()),true);assert.equal(lookupMatches(gold,'bad'),false);assert.equal(lookupMatches(null,code),false)
})
test('changes invalidate prior verification',()=>{
 const input={code,amount:'32',verified:true}
 assert.equal(verifiedFieldChange(input,'amount','35').verified,false)
 assert.equal(verifiedFieldChange(input,'verified',true).verified,true)
 assert.equal(input.verified,true)
})
