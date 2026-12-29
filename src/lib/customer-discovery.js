import {FACETS,FAMILIES,discoveryValues,normalizeDiscovery} from './discovery.js'
import {STORE_FILTER_KEYS} from './store-filter-state.js'
const allowed=new Set([...STORE_FILTER_KEYS,...Object.keys(FACETS)])
export function cleanSearch(query) {
  const p=new URLSearchParams(typeof query==='string'?query:'')
  const next=new URLSearchParams()
  for(const [key,value] of p) if(allowed.has(key)&&value.trim()&&value.length<=160&&next.getAll(key).length<30)next.append(key,value)
  next.sort()
  return next.toString().length<=3500?next.toString():''
}
export function cleanSavedSearches(value) {
  if(!Array.isArray(value))return []
  const list=[]
  for(const item of value){
    if(!item||typeof item.name!=='string'||typeof item.query!=='string')continue
    const name=item.name.trim().slice(0,48),query=cleanSearch(item.query)
    if(!name||!query||list.some(s=>s.query===query))continue
    list.push({name,query})
    if(list.length>=8)break
  }
  return list
}
export function addSavedSearch(list,name,query){
  const clean=cleanSavedSearches(list),newQuery=cleanSearch(query),label=typeof name==='string'?name.trim().slice(0,48):''
  if(!label||!newQuery)return clean
  return [{name:label,query:newQuery},...clean.filter(x=>x.query!==newQuery)].slice(0,8)
}
export function cleanPreferences(value){
  const profile={}
  for(const key of Object.keys(FACETS))profile[key]=Array.isArray(value?.[key])?[...new Set(value[key].filter(v=>typeof v==='string'&&v.length<=80).map(normalizeDiscovery).filter(Boolean))].slice(0,30):[]
  return profile
}
export function profileLabels(profile){
  return Object.entries(cleanPreferences(profile)).flatMap(([key,values])=>values.map(value=>({key,value,label:key==='familia'?FAMILIES.find(f=>f[0]===value)?.[1]||value:key==='volumen'?value+' ml':value})))
}
export function rankRecommendations(products,profile,notes={},excluded=[],limit=8){
  const prefs=cleanPreferences(profile),exclusions=new Set(excluded),weights={familia:3,acorde:3,nota:2,volumen:1}
  if(!Object.values(prefs).some(v=>v.length))return []
  return products.filter(p=>p.agotado!==true&&Number(p.precioUSD)>0&&!exclusions.has(p.id)).map(product=>{
    const matched=Object.keys(FACETS).flatMap(key=>discoveryValues(product,key,notes[product.id]).filter(item=>prefs[key].includes(item.value)).map(item=>({key,label:item.label,weight:weights[key]})))
    return {product,matched,score:matched.reduce((sum,item)=>sum+item.weight,0)}
  }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.product.id-b.product.id).slice(0,limit)
}
