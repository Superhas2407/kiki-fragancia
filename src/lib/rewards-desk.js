import {memberCode,currencyToCents} from './rewards.js'
import {parseTieredMember,earnedUnits,POINT_UNITS,tierProgress} from './rewards-tiers.js'

export function parseStaffMember(raw,requestedCode){
 const code=memberCode(requestedCode)
 if(!code||raw?.code!==code||typeof raw.optedIn!=='boolean')throw Error('Invalid membership lookup')
 if(!raw.optedIn){
  if(raw.tier!==null||raw.balance!==null||raw.balanceUnits!==null||raw.qualifyingCents!==null||raw.reviewHold!==false)throw Error('Invalid nonmember lookup')
  return {code,optedIn:false}
 }
 if(typeof raw.reviewHold!=='boolean')throw Error('Invalid review hold')
 return {code,optedIn:true,...parseTieredMember(raw),balance:raw.balance,reviewHold:raw.reviewHold}
}

export function staffSaleEstimate(member,input){
 if(!member?.optedIn||member.code!==memberCode(input.code))return null
 const cents=currencyToCents(input.amount)
 if(cents===null||!Number.isSafeInteger(member.qualifyingCents+cents))return null
 const units=earnedUnits(cents,member.tier)
 return {units,points:units/POINT_UNITS,current:tierProgress(member.qualifyingCents),projected:tierProgress(member.qualifyingCents+cents)}
}

export function lookupMatches(member,code){return !!member&&member.code===memberCode(code)}

export function verifiedFieldChange(input,key,value){
 return {...input,[key]:value,...(key==='verified'?{}:{verified:false})}
}
