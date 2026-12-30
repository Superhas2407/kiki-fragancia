import test from 'node:test'
import assert from 'node:assert/strict'
import {redemptionCode,parseStaffRedemption,staffRedemptionQuote,staffRedemptionPayload,parseStaffRedemptionResult} from '../src/lib/rewards-staff-redemption.js'
const member='KF-0123456789ABCDEF',code='KFR-0123456789ABCDEF0123456789ABCDEF'
const raw={memberCode:member,code,rewardPoints:25,kind:'discount',minimumCents:3500,discountCents:300,status:'reserved',createdAt:'2026-12-30T10:00:00Z',expiresAt:'2026-12-30T10:30:00Z',reviewHold:false,receipt:null}
const snapshot=parseStaffRedemption(raw,member,code)
const draft={enabled:true,code,subtotal:'35',noOtherOffer:true,giftAvailable:false}
const sale={p_code:member,p_receipt:'STORE-1',p_channel:'store',p_amount_cents:3200,p_items:[{productId:1,quantity:1,name:'Perfume',house:'Marca',ml:100}]}
test('canonical codes and strict bound lookup responses',()=>{
 assert.equal(redemptionCode(code.toLowerCase()),code);assert.equal(redemptionCode('KFR-x'),null)
 for(const bad of [{...raw,memberCode:'KF-AAAAAAAAAAAAAAAA'},{...raw,code:'KFR-'+ 'A'.repeat(32)},{...raw,discountCents:301},{...raw,minimumCents:1},{...raw,reviewHold:null},{...raw,receipt:'STORE-1'},{...raw,expiresAt:raw.createdAt},{...raw,status:'consumed'}])assert.throws(()=>parseStaffRedemption(bad,member,code))
 assert.equal(parseStaffRedemption({...raw,status:'consumed',receipt:'STORE-1'},member,code).receipt,'STORE-1')
})
test('exact net amount and atomic payload from verified purchase',()=>{
 assert.deepEqual(staffRedemptionQuote(snapshot,{code:member},draft),{subtotal:3500,netCents:3200,eligible:true})
 assert.deepEqual(staffRedemptionPayload(sale,snapshot,draft),{...sale,p_redemption_code:code,p_subtotal_cents:3500,p_other_offer:false,p_gift_available:false})
})
test('fail closed on remote, missing confirmation, wrong amount or customer, nonreserved, held or low subtotal',()=>{
 for(const s of [null,{...sale,p_channel:'web'},{...sale,p_amount_cents:3500},{...sale,p_code:'KF-AAAAAAAAAAAAAAAA'}])assert.equal(staffRedemptionPayload(s,snapshot,draft),null)
 for(const d of [{...draft,enabled:false},{...draft,noOtherOffer:false},{...draft,subtotal:'34.99'},{...draft,code:'bad'}])assert.equal(staffRedemptionPayload(sale,snapshot,d),null)
 for(const r of [{...snapshot,status:'expired'},{...snapshot,status:'consumed'},{...snapshot,reviewHold:true}])assert.equal(staffRedemptionPayload(sale,r,draft),null)
})
test('gift requires explicit availability and net equals subtotal',()=>{
 const gift=parseStaffRedemption({...raw,rewardPoints:10,kind:'gift',discountCents:0},member,code)
 assert.equal(staffRedemptionPayload({...sale,p_amount_cents:3500},gift,draft),null)
 assert.equal(staffRedemptionPayload({...sale,p_amount_cents:3500},gift,{...draft,giftAvailable:true}).p_gift_available,true)
})
test('response confirms matching consumed redemption and exact award',()=>{
 const result={sale:{recorded:true,points:2,earnedUnits:16000,earnedTier:'black'},redemption:{...raw,status:'consumed'}}
 assert.deepEqual(parseStaffRedemptionResult(result,snapshot),result.sale)
 assert.equal(parseStaffRedemptionResult({...result,sale:{...result.sale,recorded:false}},snapshot).recorded,false)
 for(const bad of [{...result,redemption:raw},{...result,redemption:{...result.redemption,code:'bad'}},{...result,sale:{...result.sale,points:3}}])assert.throws(()=>parseStaffRedemptionResult(bad,snapshot))
})
