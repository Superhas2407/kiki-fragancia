import {tasteContext,evaluateTaste} from './personalization.js'
import {normalizeDiscovery} from './discovery.js'
import {promotionForProduct} from '../data/store-promotions.js'
const identity=p=>normalizeDiscovery(p.house)+'|'+normalizeDiscovery(p.name)
// Match only active campaign SKUs whose current catalog state was explicitly confirmed.
export function rankPersonalPromotions(products,promotions,availableIds,profile,collection,favorites,watchIds,accords={},notes={},limit=3){
 const ctx=tasteContext(products,profile,collection,favorites),available=new Set(availableIds),watch=new Set(watchIds.map(String))
 const byCampaign=new Map()
 for(const p of products){
  if(!available.has(p.id)||!(Number(p.precioUSD)>0))continue
  const promo=promotionForProduct({...p,agotado:false},promotions)
  if(!promo||promo.count===1&&Number(promo.price)>=Number(p.precioUSD))continue
  const favorite=ctx.favoriteIds.has(String(p.id)),followed=watch.has(String(p.id))
  // Discovery should avoid owned bottles, except direct interest in the exact SKU.
  if(!favorite&&!followed&&(ctx.ownedIds.has(String(p.id))||ctx.ownedKeys.has(identity(p))))continue
  const match=evaluateTaste(p,ctx,accords,notes)
  if(!favorite&&!followed&&!match.score)continue
  const reason=favorite?'Está en tus favoritos':followed?'Sigues su reposición':match.pref.matches.length?'Tu perfil: '+match.pref.matches.slice(0,3).map(t=>t.label).join(', '):'Acordes en común con '+match.closest.product.name
  const score=(favorite?100:0)+(followed?80:0)+match.score
  if(!byCampaign.has(promo.id))byCampaign.set(promo.id,{promotion:promo,matches:[]})
  byCampaign.get(promo.id).matches.push({product:p,reason,score})
 }
 return [...byCampaign.values()].map(c=>{c.matches.sort((a,b)=>b.score-a.score||a.product.id-b.product.id);return {...c,score:c.matches[0].score}}).sort((a,b)=>b.score-a.score||a.promotion.id.localeCompare(b.promotion.id)).slice(0,limit)
}
