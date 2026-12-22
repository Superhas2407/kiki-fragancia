import {validateSale,memberCode,receiptRef} from './rewards.js'
import {cleanCollection,COLLECTION_LIMIT,addToCollection} from './customer-collection.js'
import {normalizeDiscovery} from './discovery.js'
const uid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export function purchaseItem(p,quantity=1){
 const productId=Number(p?.id??p?.productId),name=typeof p?.name==='string'?p.name.trim():'',house=typeof p?.house==='string'?p.house.trim():''
 const ml=p?.ml==null||p.ml===''?null:Number(p.ml)
 if(!Number.isSafeInteger(productId)||productId<1||!name||name.length>140||!house||house.length>80||!Number.isInteger(quantity)||quantity<1||quantity>50||ml!==null&&(!Number.isInteger(ml)||ml<1||ml>1000))return null
 return {productId,house,name,ml,quantity}
}
export function checkedLines(lines){
 if(!Array.isArray(lines)||lines.length<1||lines.length>30)return null
 const result=lines.map(p=>purchaseItem(p,p.quantity))
 if(result.some(p=>!p)||new Set(result.map(p=>p.productId)).size!==result.length)return null
 return result.sort((a,b)=>a.productId-b.productId)
}
export function validatePurchase(input,lines){
 const sale=validateSale(input),items=checkedLines(lines)
 return sale&&items?{...sale,p_items:items}:null
}
export function parsePurchaseStatus(raw){
 if(typeof raw?.enabled!=='boolean'||typeof raw.hasMore!=='boolean'||(raw.code!==null&&!memberCode(raw.code))||!Array.isArray(raw.purchases)||raw.purchases.length>20||(!raw.code&&(raw.purchases.length||raw.hasMore)))throw Error('Invalid purchase history')
 const purchases=raw.purchases.map(s=>{
  if(!uid(s.id)||!receiptRef(s.receipt)||!['store','web'].includes(s.channel)||!Number.isSafeInteger(s.amountCents)||s.amountCents<1||s.amountCents>10000000||!Number.isSafeInteger(s.points)||s.points<0||typeof s.reversed!=='boolean'||!Number.isFinite(Date.parse(s.date))||!Array.isArray(s.items))throw Error('Invalid sale')
  const items=s.items.length?checkedLines(s.items):[]
  if(!items)throw Error('Invalid sale items')
  return {...s,items}
 })
 if(new Set(purchases.map(s=>s.id)).size!==purchases.length||raw.hasMore&&!purchases.length)throw Error('Invalid page')
 return {enabled:raw.enabled,code:raw.code,purchases,hasMore:raw.hasMore}
}
export function currentPurchaseProduct(item,products){
 const p=products.find(p=>Number(p.id)===item.productId)
 return p&&normalizeDiscovery(p.house)===normalizeDiscovery(item.house)&&normalizeDiscovery(p.name)===normalizeDiscovery(item.name)&&(item.ml===null||Number(p.ml)===item.ml)?p:null
}
export function addPurchasedPerfume(collection,sale,item){
 const existing=cleanCollection(collection)
 const recorded=sale.items?.find(i=>i.productId===item.productId)
 if(sale.reversed!==false||!recorded||existing.length>=COLLECTION_LIMIT)return existing
 return addToCollection(existing,{id:recorded.productId,house:recorded.house,name:recorded.name,ml:recorded.ml})
}
export function mergePurchasePages(previous,next){
 const known=new Set(previous.map(x=>x.id))
 return [...previous,...next.filter(x=>!known.has(x.id))]
}
