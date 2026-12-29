import test from 'node:test'
import assert from 'node:assert/strict'
import {REDEMPTION_OPTIONS,redemptionPreview} from '../src/lib/rewards-redemption-preview.js'
const example={pointsRequired:40,balance:40,subtotalCents:6000,hasOtherOffer:false,giftAvailable:false}
test('approved rewards retain point costs and proposed minimums',()=>{
 assert.deepEqual(REDEMPTION_OPTIONS.map(r=>r.points),[10,25,40,60,80,120,160])
 assert.equal(REDEMPTION_OPTIONS[2].minimumCents,6000)
 assert.equal(REDEMPTION_OPTIONS[2].discountCents,500)
})
test('eligible preview deducts example points and discount only from hypothetical values',()=>{
 const x=redemptionPreview(example)
 assert.equal(x.eligible,true);assert.equal(x.remainingPoints,0);assert.equal(x.discountCents,500);assert.equal(x.payableCents,5500);assert.equal(x.previewOnly,true)
 assert.equal(example.balance,40);assert.equal(example.subtotalCents,6000)
})
test('insufficient points and below minimum never deduct points',()=>{
 for(const update of [{balance:39},{subtotalCents:5999}]){
  const x=redemptionPreview({...example,...update})
  assert.equal(x.eligible,false);assert.equal(x.discountCents,0);assert.equal(x.remainingPoints,update.balance??example.balance)
 }
})
test('no stacking promotions, no discount over 10%, no gifts without availability',()=>{
 assert.ok(redemptionPreview({...example,hasOtherOffer:true}).reasons.includes('other-offer'))
 assert.ok(redemptionPreview({...example,subtotalCents:4999}).reasons.includes('discount-cap'))
 const gift={...example,pointsRequired:10,subtotalCents:3500,balance:10}
 assert.equal(redemptionPreview(gift).eligible,false)
 assert.equal(redemptionPreview({...gift,giftAvailable:true}).eligible,true)
 assert.equal(redemptionPreview({...gift,giftAvailable:true}).payableCents,3500)
})
test('invalid or fabricated reward inputs are rejected',()=>{
 for(const update of [{pointsRequired:99},{balance:-1},{balance:4.5},{subtotalCents:1.1},{subtotalCents:10000001},{hasOtherOffer:'false'}])assert.equal(redemptionPreview({...example,...update}),null)
})
