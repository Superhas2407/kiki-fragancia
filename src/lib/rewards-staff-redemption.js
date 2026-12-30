import {memberCode,receiptRef,currencyToCents} from './rewards.js'
import {REDEMPTION_OPTIONS} from './rewards-redemption-preview.js'

export function redemptionCode(value){
 const code=String(value??'').trim().toUpperCase()
 return /^KFR-[A-F0-9]{32}$/.test(code)?code:null
}

export function parseStaffRedemption(raw,member,code){
 const expected=memberCode(member),reservation=redemptionCode(code)
 const reward=REDEMPTION_OPTIONS.find(r=>r.points===raw?.rewardPoints)
 const status=raw?.status,used=status==='consumed'||status==='refunded'
 if(!expected||!reservation||raw?.memberCode!==expected||raw.code!==reservation||!reward
 ||raw.kind!==reward.kind||raw.minimumCents!==reward.minimumCents||raw.discountCents!==reward.discountCents
 ||!['reserved','expired','cancelled','consumed','refunded'].includes(status)||typeof raw.reviewHold!=='boolean'
 ||!Number.isFinite(Date.parse(raw.createdAt))||!Number.isFinite(Date.parse(raw.expiresAt))
 ||Date.parse(raw.expiresAt)<=Date.parse(raw.createdAt)||(used?!receiptRef(raw.receipt):raw.receipt!==null))
 throw Error('Invalid redemption response')
 return {...reward,memberCode:expected,code:reservation,status,reviewHold:raw.reviewHold,receipt:used?receiptRef(raw.receipt):null,expiresAt:raw.expiresAt}
}
export function staffRedemptionQuote(snapshot,input,draft){
 if(!snapshot||snapshot.status!=='reserved'||snapshot.reviewHold||snapshot.memberCode!==memberCode(input.code)||snapshot.code!==redemptionCode(draft.code))return null
 const subtotal=currencyToCents(draft.subtotal)
 if(subtotal===null)return null
 const netCents=subtotal-snapshot.discountCents
 const eligible=subtotal>=snapshot.minimumCents&&snapshot.discountCents<=Math.floor(subtotal/10)&&netCents>0
 return {subtotal,netCents,eligible}
}
export function staffRedemptionPayload(sale,snapshot,draft){
 if(!sale||sale.p_channel!=='store'||!draft.enabled||draft.noOtherOffer!==true||!snapshot)return null
 const quote=staffRedemptionQuote(snapshot,{code:sale.p_code},draft)
 if(!quote?.eligible||sale.p_amount_cents!==quote.netCents||(snapshot.kind==='gift'&&draft.giftAvailable!==true))return null
 return {...sale,p_redemption_code:snapshot.code,p_subtotal_cents:quote.subtotal,p_other_offer:false,p_gift_available:snapshot.kind==='gift'}
}
export function parseStaffRedemptionResult(raw,snapshot){
 const sale=raw?.sale,r=raw?.redemption
 if(!snapshot||typeof sale?.recorded!=='boolean'||!Number.isSafeInteger(sale.points)||sale.points<0||
 !Number.isSafeInteger(sale.earnedUnits)||sale.earnedUnits<0||Math.floor(sale.earnedUnits/6000)!==sale.points||
 !['classic','gold','black','prive'].includes(sale.earnedTier)||r?.status!=='consumed'||r.code!==snapshot.code||
 r.rewardPoints!==snapshot.points||r.kind!==snapshot.kind||r.discountCents!==snapshot.discountCents||r.minimumCents!==snapshot.minimumCents)
 throw Error('Invalid redemption confirmation')
 return sale
}
