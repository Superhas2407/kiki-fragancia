import {REWARDS_CATALOG} from './rewards-tiers.js'

// Commercial proposal only. Never use this preview to authorize a real coupon.
const MINIMUMS=Object.freeze({10:3500,25:3500,40:6000,60:7000,80:10000,120:15000,160:20000})
export const REDEMPTION_OPTIONS=Object.freeze(REWARDS_CATALOG.map(r=>Object.freeze({...r,minimumCents:MINIMUMS[r.points],discountCents:r.kind==='discount'?r.amount*100:0})))
export function redemptionPreview({pointsRequired,balance,subtotalCents,hasOtherOffer=false,giftAvailable=false}){
 const reward=REDEMPTION_OPTIONS.find(r=>r.points===pointsRequired)
 if(!reward||!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(subtotalCents)||subtotalCents<0||subtotalCents>10000000||typeof hasOtherOffer!=='boolean'||typeof giftAvailable!=='boolean')return null
 const reasons=[]
 if(balance<reward.points)reasons.push('points')
 if(subtotalCents<reward.minimumCents)reasons.push('minimum')
 if(hasOtherOffer)reasons.push('other-offer')
 // Exact cents: a proposed maximum of 10% of eligible purchase subtotal.
 if(reward.discountCents>Math.floor(subtotalCents/10))reasons.push('discount-cap')
 if(reward.kind==='gift'&&!giftAvailable)reasons.push('gift-stock')
 const eligible=reasons.length===0
 return {reward,eligible,reasons,remainingPoints:eligible?balance-reward.points:balance,discountCents:eligible?reward.discountCents:0,payableCents:subtotalCents-(eligible?reward.discountCents:0),previewOnly:true}
}
