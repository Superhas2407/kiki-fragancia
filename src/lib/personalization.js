import {normalizeDiscovery} from './discovery.js'
import {cleanCollection} from './customer-collection.js'
import {compareTraits,preferenceMatches,collectionOverlap} from './product-compare.js'

const key=p=>normalizeDiscovery(p.house)+'|'+normalizeDiscovery(p.name)
const id=p=>String(p.id)
export const RECENT_LIMIT=12
export function recordRecent(previous,productId){
 const s=String(productId??'')
 if(!/^[a-zA-Z0-9_-]{1,48}$/.test(s))return previous
 return [s,...previous.filter(x=>x!==s)].slice(0,RECENT_LIMIT)
}
export function recentProducts(ids,products,excludeId=null){
 const map=new Map(products.map(p=>[id(p),p]))
 return ids.filter(x=>x!==String(excludeId)).map(x=>map.get(x)).filter(Boolean)
}
function common(a,b){
 const set=new Set(b.map(t=>t.value))
 const shared=a.filter(t=>set.has(t.value))
 return {shared,ratio:shared.length/(new Set([...a.map(t=>t.value),...set]).size||1)}
}
export function tasteContext(products,profile,collection=[],favorites=[]){
 const entries=cleanCollection(collection),ownedIds=new Set(entries.map(e=>e.id).filter(Boolean)),ownedKeys=new Set(entries.map(key))
 const likedIds=new Set([...favorites.map(String),...entries.filter(e=>e.rating>=4).map(e=>e.id).filter(Boolean)])
 const favoriteIds=new Set(favorites.map(String)),favoriteKeys=new Set(products.filter(p=>favoriteIds.has(id(p))).map(key))
 const liked=products.filter(p=>likedIds.has(id(p)))
 return {profile,entries,ownedIds,ownedKeys,favoriteIds,favoriteKeys,liked}
}
export function evaluateTaste(product,context,accords={},notes={}){
 const pref=preferenceMatches(product,context.profile,accords,notes)
 const current=compareTraits(product,'acorde',accords),currentNotes=compareTraits(product,'nota',accords,notes)
 let closest=null
 for(const ref of context.liked){
  if(key(ref)===key(product)||id(ref)===id(product))continue
  const a=common(current,compareTraits(ref,'acorde',accords)),n=common(currentNotes,compareTraits(ref,'nota',accords,notes))
  // A single widespread note/accord is not sufficient evidence for a recommendation.
  if(a.shared.length<2&&!(a.shared.length===1&&n.shared.length>=2))continue
  const score=a.ratio*12+n.ratio*5
  if(!closest||score>closest.score)closest={product:ref,shared:a.shared,notes:n.shared,score}
 }
 const weighted=pref.matches.reduce((sum,t)=>sum+(t.key==='acorde'?4:t.key==='familia'?3:2),0)
 const score=weighted+(closest?.score||0)
 return {pref,closest,score}
}
export function rankPersonalized(products,profile,collection,favorites,accords={},notes={},options={}){
 const context=tasteContext(products,profile,collection,favorites),eligible=options.eligibleIds?new Set(options.eligibleIds.map(String)):null
 const result=[]
 for(const product of products){
  if(product.agotado||!(Number(product.precioUSD)>0)||(eligible&&!eligible.has(id(product))))continue
  if(context.ownedIds.has(id(product))||context.ownedKeys.has(key(product))||context.favoriteIds.has(id(product))||context.favoriteKeys.has(key(product)))continue
  const match=evaluateTaste(product,context,accords,notes)
  if(!match.score)continue
  const reasons=[]
  if(match.pref.matches.length)reasons.push('Tu perfil: '+match.pref.matches.slice(0,3).map(t=>t.label).join(', '))
  if(match.closest)reasons.push('En común con '+match.closest.product.name+': '+match.closest.shared.slice(0,3).map(t=>t.label).join(', '))
  result.push({product,...match,reasons})
 }
 result.sort((a,b)=>b.score-a.score||id(a.product).localeCompare(id(b.product),'es',{numeric:true}))
 const unique=new Set(),houses=new Map(),selected=[]
 while(selected.length<(options.limit||4)){
  const remaining=result.filter(r=>!unique.has(key(r.product)))
  if(!remaining.length)break
  const threshold=remaining[0].score-3
  const next=remaining.filter(r=>r.score>=threshold).reduce((best,r)=>!best||r.score-(houses.get(normalizeDiscovery(r.product.house))||0)*3>best.score-(houses.get(normalizeDiscovery(best.product.house))||0)*3?r:best,null)
  selected.push(next);unique.add(key(next.product));const h=normalizeDiscovery(next.product.house);houses.set(h,(houses.get(h)||0)+1)
 }
 return selected
}
export function productAffinity(product,products,profile,collection,favorites,accords={},notes={}){
 const ctx=tasteContext(products,profile,collection,favorites),taste=evaluateTaste(product,ctx,accords,notes)
 const overlap=collectionOverlap(product,ctx.entries,products,accords)
 let comparable=null
 if(overlap.closest){
  comparable=products.find(p=>p.house===overlap.closest.house&&p.name===overlap.closest.name&&ctx.ownedIds.has(String(p.id)))||null
 }
 return {...taste,owned:overlap.owned,collectionMatch:overlap.closest,comparable}
}
