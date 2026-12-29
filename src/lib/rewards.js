import {parseTieredMember} from './rewards-tiers.js'
export function currencyToCents(value){
 const s=String(value??'').trim().replace(',','.')
 if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(s))return null
 const [units,fraction='']=s.split('.')
 const cents=Number(units)*100+Number(fraction.padEnd(2,'0'))
 return Number.isSafeInteger(cents)&&cents>=1&&cents<=10000000?cents:null
}
export function memberCode(value){const s=String(value??'').trim().toUpperCase();return /^KF-[A-F0-9]{16}$/.test(s)?s:null}
export function receiptRef(value){const s=String(value??'').trim().toUpperCase();return /^[A-Z0-9][A-Z0-9._/-]{2,79}$/.test(s)?s:null}
export function validateSale(input){
 const code=memberCode(input.code),receipt=receiptRef(input.receipt),amountCents=currencyToCents(input.amount)
 if(!code||!receipt||!amountCents||!['store','web'].includes(input.channel)||input.verified!==true)return null
 return {p_code:code,p_receipt:receipt,p_amount_cents:amountCents,p_channel:input.channel}
}
export function parseRewardsStatus(value){
 if(!value||typeof value.enabled!=='boolean')throw Error('Invalid rewards status')
 const tiered=value.policyVersion===2
 if(!tiered&&value.enabled&&(!Number.isInteger(value.pointsPerUsd)||value.pointsPerUsd<1||value.pointsPerUsd>100))throw Error('Invalid rewards policy')
 if(tiered&&value.redemptionEnabled!==false)throw Error('Unexpected redemption policy')
 if(value.member===null)return tiered?{enabled:value.enabled,policyVersion:2,redemptionEnabled:false,member:null}:{enabled:value.enabled,pointsPerUsd:value.pointsPerUsd,member:null}
 const m=value.member
 if(!memberCode(m?.code)||!Number.isSafeInteger(m?.balance)||m.balance<0||!Array.isArray(m.history))throw Error('Invalid rewards member')
 const history=m.history.filter(h=>typeof h.id==='string'&&['store','web'].includes(h.channel)&&Number.isSafeInteger(h.points)&&h.points>=0&&typeof h.reversed==='boolean'&&Number.isFinite(Date.parse(h.date))).slice(0,20)
 if(tiered){
  const tierHistory=history.map(h=>{if(!Number.isSafeInteger(h.earnedUnits)||h.earnedUnits<0||Math.floor(h.earnedUnits/6000)!==h.points||!['classic','gold','black','prive'].includes(h.earnedTier))throw Error('Invalid tier award');return h})
  return {enabled:value.enabled,policyVersion:2,redemptionEnabled:false,member:{code:m.code,balance:m.balance,history:tierHistory,...parseTieredMember(m)}}
 }
 return {enabled:value.enabled,pointsPerUsd:value.pointsPerUsd,member:{code:m.code,balance:m.balance,history}}
}
export function isRewardsUnconfigured(error){return ['PGRST202','42883'].includes(error?.code)}
