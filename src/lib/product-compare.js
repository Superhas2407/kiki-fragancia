import {discoveryValues,normalizeDiscovery} from './discovery.js'
import {cleanCollection} from './customer-collection.js'

export const COMPARE_LIMIT=3
export function cleanCompareIds(values){
  if(!Array.isArray(values))return []
  return [...new Set(values.map(x=>String(x??'').trim()).filter(x=>/^[a-zA-Z0-9_-]{1,48}$/.test(x)))].slice(0,COMPARE_LIMIT)
}
export function toggleCompare(ids,id){
  const list=cleanCompareIds(ids),key=cleanCompareIds([id])[0]
  if(!key)return list
  return list.includes(key)?list.filter(x=>x!==key):list.length<COMPARE_LIMIT?[...list,key]:list
}
export function compareUrl(ids,path='/comparar'){
  const params=new URLSearchParams()
  for(const id of cleanCompareIds(ids))params.append('comparar',id)
  return path+(params.size?'?'+params.toString():'')
}
export function selectedProducts(ids,products){
  const map=new Map(products.map(p=>[String(p.id),p]))
  return cleanCompareIds(ids).map(id=>map.get(id)).filter(Boolean)
}
export function compareSearch(products,query,ids){
  const tokens=normalizeDiscovery(query).split(' ').filter(Boolean),excluded=new Set(cleanCompareIds(ids))
  if(!tokens.length)return []
  return products.filter(p=>p.id!=null&&!excluded.has(String(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.tipo,p.ml].join(' ')).includes(t))).slice(0,8)
}
export function compareTraits(product,facet,accords={},notes={}){
  const p=facet==='acorde'&&!product.acordes?.length?{...product,acordes:accords[product.id]||[]}:product
  return discoveryValues(p,facet,notes[product.id])
}
export function preferenceMatches(product,profile,accords={},notes={}){
  const facets=['familia','acorde','nota']
  let preferred=0,covered=0
  const matches=[]
  for(const key of facets){
    const requested=new Set(Array.isArray(profile?.[key])?profile[key].filter(v=>typeof v==='string').map(normalizeDiscovery).filter(Boolean):[])
    preferred+=requested.size
    if(!requested.size)continue
    const actual=compareTraits(product,key,accords,notes)
    if(actual.length)covered+=requested.size
    for(const t of actual)if(requested.has(t.value))matches.push({...t,key})
  }
  return {preferred,covered,matches}
}
const identity=p=>normalizeDiscovery(p.house)+'|'+normalizeDiscovery(p.name)
export function collectionOverlap(product,collection,products,accords={}){
  const entries=cleanCollection(collection),owned=entries.some(e=>e.id===String(product.id)||identity(e)===identity(product))
  const current=compareTraits(product,'acorde',accords)
  if(owned)return {owned:true,closest:null}
  if(!current.length)return {owned:false,closest:null}
  const byId=new Map(products.map(p=>[String(p.id),p]))
  let closest=null
  for(const e of entries){
    const p=byId.get(e.id);if(!p)continue
    const other=compareTraits(p,'acorde',accords),set=new Set(other.map(t=>t.value))
    const shared=current.filter(t=>set.has(t.value)),union=new Set([...current.map(t=>t.value),...set]).size
    if(!shared.length)continue
    const ratio=shared.length/union
    if(!closest||ratio>closest.ratio)closest={name:p.name,house:p.house,shared,ratio}
  }
  return {owned:false,closest}
}
export function pairwiseAccords(products,accords={}){
  const pairs=[]
  for(let i=0;i<products.length;i++)for(let j=i+1;j<products.length;j++){
    const a=products[i],b=products[j],av=compareTraits(a,'acorde',accords),bv=compareTraits(b,'acorde',accords)
    const as=new Set(av.map(t=>t.value)),bs=new Set(bv.map(t=>t.value))
    pairs.push({a,b,known:!!(av.length&&bv.length),shared:av.filter(t=>bs.has(t.value)),onlyA:av.filter(t=>!bs.has(t.value)),onlyB:bv.filter(t=>!as.has(t.value))})
  }
  return pairs
}

export const comparePairKey=(a,b)=>[String(a.id),String(b.id)].sort().join(':')
export function comparisonView(selected,compact,pairKey,accords={}){
  const allPairs=pairwiseAccords(selected,accords)
  const activePair=allPairs.find(p=>comparePairKey(p.a,p.b)===pairKey)||allPairs[0]
  const paired=compact&&selected.length===3&&!!activePair
  const visible=paired?[activePair.a,activePair.b]:selected
  return {allPairs,activePair,visible,differences:paired?[activePair]:allPairs,hidden:paired?selected.find(p=>!visible.some(v=>String(v.id)===String(p.id))):null}
}
